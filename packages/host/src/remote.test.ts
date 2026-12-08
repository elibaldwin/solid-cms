import { createTaggedCache, externalTag } from "@cms/core/server";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { keptFile, keptJsonResponse, remoteJsonSource, type RemoteJsonOptions } from "./remote";
import { watchSources, type CachedPage } from "./site";

// CHART-8: a remote chart's data is read on the server, kept, and never holds up a page. The remote host here is a
// stand-in fetch: each address answers after a delay, with a status and a body.
interface Remote {
  ms: number;
  status?: number;
  body?: string;
}
let dir: string;
let remote: Record<string, Remote>;
let requests: string[];
const stand: NonNullable<RemoteJsonOptions["fetch"]> = async (url, init) => {
  requests.push(url);
  const answer = remote[url] ?? { ms: 0, status: 404 };
  await new Promise<void>((done, fail) => {
    const timer = setTimeout(done, answer.ms);
    init.signal?.addEventListener("abort", () => (clearTimeout(timer), fail(new Error("timed out"))));
  });
  return new Response(answer.body ?? "", { status: answer.status ?? 200 });
};
const chart = (n: number) => `https://charts.example/flourish/chart-${n}.json`;
const make = (more: Partial<RemoteJsonOptions> = {}) => remoteJsonSource({ dir, hosts: ["charts.example"], waitMs: 100, timeoutMs: 1000, retryMs: 300, fetch: stand, ...more });

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "cms-remote-"));
  remote = {};
  requests = [];
});
afterEach(() => rm(dir, { recursive: true, force: true }));

test("CHART-8: a remote chart's JSON is read once and kept, one file per address, and a page whose data is kept makes no request", async () => {
  remote[chart(1)] = { ms: 5, body: '{"data":{"rows":[1]}}' };
  remote[chart(2)] = { ms: 5, body: '{"data":{"rows":[2]}}' };
  expect(await make().resolve([chart(1), chart(2)])).toEqual({ [chart(1)]: { data: { rows: [1] } }, [chart(2)]: { data: { rows: [2] } } });
  expect((await readdir(dir)).filter((name) => name.endsWith(".json"))).toHaveLength(2);
  requests = [];
  // Another process, or this one after a restart, reads the copies.
  expect(await make().resolve([chart(1)])).toEqual({ [chart(1)]: { data: { rows: [1] } } });
  expect(requests).toEqual([]);
});

test("CHART-8: a slow read doesn't hold up the page; it goes on, and when it lands the pages that went without are dropped", async () => {
  remote[chart(3)] = { ms: 300, body: '{"data":{}}' };
  const source = make();
  const cache = createTaggedCache<CachedPage>({ maxBytes: 1_000_000, sizeOf: (page) => page.html.length });
  watchSources({ flourish: source }, cache);
  const started = performance.now();
  expect(await source.resolve([chart(3)])).toEqual({});
  expect(performance.now() - started).toBeLessThan(250);
  cache.set("/answers/tide", { html: "<p>the chart's image</p>", deps: [externalTag("flourish", chart(3))] }, [externalTag("flourish", chart(3))]);
  // A second page while the read is under way joins it, and doesn't start another.
  expect(await source.resolve([chart(3)])).toEqual({});
  expect(requests).toEqual([chart(3)]);
  await new Promise((done) => setTimeout(done, 350));
  expect(cache.get("/answers/tide")).toBeUndefined();
  expect(await source.resolve([chart(3)])).toEqual({ [chart(3)]: { data: {} } });
  expect(requests).toEqual([chart(3)]);
});

test("CHART-8: a failed read isn't repeated on every request, and is tried again after a while", async () => {
  remote[chart(4)] = { ms: 0, status: 503 };
  remote[chart(5)] = { ms: 0, body: "not json" };
  remote[chart(6)] = { ms: 5000 };
  const source = make({ timeoutMs: 150, retryMs: 800 });
  for (let page = 0; page < 3; page++) expect(await source.resolve([chart(4), chart(5), chart(6)])).toEqual({});
  await new Promise((done) => setTimeout(done, 100));
  expect(await source.resolve([chart(4), chart(5), chart(6)])).toEqual({});
  expect(requests.sort()).toEqual([chart(4), chart(5), chart(6)]);
  await new Promise((done) => setTimeout(done, 800));
  remote[chart(4)] = { ms: 0, body: '{"ok":true}' };
  expect(await source.resolve([chart(4)])).toEqual({ [chart(4)]: { ok: true } });
});

test("CHART-8: an address on a host that isn't listed, or not over https, is never requested", async () => {
  expect(await make().resolve(["https://elsewhere.example/a.json", "http://charts.example/b.json", "not an address"])).toEqual({});
  expect(requests).toEqual([]);
});

test("CHART-8: served at an address of this origin, a page gets the kept copy's address, which serves only what is kept", async () => {
  remote[chart(3)] = { ms: 5, body: '{"data":{"rows":[3]}}' };
  const answers = (await make({ servedAt: "/chart-data" }).resolve([chart(3), chart(4)])) as Record<string, { href: string }>;
  expect(Object.keys(answers)).toEqual([chart(3)]);
  const href = answers[chart(3)]!.href;
  expect(href).toMatch(/^\/chart-data\/chart-3-[0-9a-f]{16}\.json$/);
  const served = await keptJsonResponse(dir, "/chart-data", href);
  expect(await served?.json()).toEqual({ data: { rows: [3] } });
  // Nothing else is served, and nothing is asked of the other host.
  requests = [];
  expect(await keptJsonResponse(dir, "/chart-data", "/chart-data/chart-4-0123456789abcdef.json")).toBeUndefined();
  expect(await keptJsonResponse(dir, "/chart-data", "/chart-data/../secret.json")).toBeUndefined();
  expect(await keptJsonResponse(dir, "/chart-data", "/elsewhere/chart.json")).toBeUndefined();
  expect(requests).toEqual([]);
});

test("CHART-8: in a test run no host is asked: each address goes to the stand-in, which keeps nothing, and the copies are the run's own", async () => {
  const [asked, kept] = [join(dir, "asked.log"), join(dir, "kept")];
  const fetched: string[] = [];
  const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    fetched.push(String(input));
    throw new Error("A host was asked.");
  });
  process.env.CMS_REMOTE_STANDIN = asked;
  process.env.CMS_REMOTE_DIR = kept;
  try {
    const source = () => remoteJsonSource({ dir: join(dir, "app"), hosts: ["charts.example"], waitMs: 100, fetch: stand });
    expect(await source().resolve([chart(9)])).toEqual({});
    expect(fetched).toEqual([]);
    expect(requests).toEqual([]);
    expect(await readFile(asked, "utf8")).toBe(`${chart(9)}\n`);
    expect(await readdir(kept).catch(() => [])).toEqual([]);
    await mkdir(kept);
    await writeFile(keptFile(kept, chart(10)), '{"data":{"rows":[10]}}');
    expect(await source().resolve([chart(10)])).toEqual({ [chart(10)]: { data: { rows: [10] } } });
    expect(fetched).toEqual([]);
  } finally {
    spy.mockRestore();
    delete process.env.CMS_REMOTE_STANDIN;
    delete process.env.CMS_REMOTE_DIR;
  }
});

test("BLOB-4: with a Blob store, what one process kept another reads, and serves, and nothing is written to the folder", async () => {
  const { AZURITE, scratchContainer } = await import("@cms/azure-blob/testing");
  const kept = await scratchContainer("kept");
  process.env.CMS_BLOB_CONNECTION_STRING = AZURITE.connectionString;
  process.env.CMS_BLOB_KEPT_CONTAINER = kept.name;
  try {
    remote[chart(11)] = { ms: 5, body: '{"data":{"rows":[11]}}' };
    expect(await make().resolve([chart(11)])).toEqual({ [chart(11)]: { data: { rows: [11] } } });
    expect(await readdir(dir)).toEqual([]);
    // Another process: it has no copy in hand and the host doesn't answer, so the copy is the store's.
    remote = {};
    requests = [];
    expect(await make().resolve([chart(11)])).toEqual({ [chart(11)]: { data: { rows: [11] } } });
    expect(requests).toEqual([]);
    const name = keptFile(dir, chart(11)).split("/").pop()!;
    const served = await keptJsonResponse(dir, "/chart-data", `/chart-data/${name}`);
    expect(await served?.json()).toEqual({ data: { rows: [11] } });
  } finally {
    delete process.env.CMS_BLOB_CONNECTION_STRING;
    delete process.env.CMS_BLOB_KEPT_CONTAINER;
    await kept.drop();
  }
});
