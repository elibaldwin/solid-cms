import { request as http, type APIRequestContext } from "@playwright/test";
import { createPreviewToken } from "@cms/core/server";
import { attempt, builtDir, e2eDatabase, expect, test } from "@cms/e2e";
import { spawn, type ChildProcess } from "node:child_process";
import { readdirSync } from "node:fs";
import { createServer } from "node:net";

// ADMIT-1 to ADMIT-3, on a production server of the reference app started here with small bounds: two pages drawn at
// once, two more waiting, at most 700 ms. It shares the prod run's database. Its pages are made slow by the Slow block,
// which waits before its page is drawn, so the bounds fill without the machine being busy.
const SECRET = "admit-spec-secret";
const port = (base: number) => base + Number(process.env.CMS_PORT_OFFSET ?? 0);

async function serve(at: number, env: Record<string, string>): Promise<{ origin: string; stop(): Promise<void> }> {
  const server: ChildProcess = spawn("bun", [`${builtDir()}/server/node.js`], { env: { ...process.env, PORT: String(at), CMS_SCHEDULER_MS: "0", CMS_PREVIEW_SECRET: SECRET, ...env }, stdio: "ignore" });
  const origin = `http://localhost:${at}`;
  const stop = async () => {
    if (server.exitCode !== null) return;
    server.kill("SIGTERM");
    await new Promise((done) => server.once("exit", done));
  };
  for (const until = Date.now() + 30_000; Date.now() < until; ) {
    if (await fetch(`${origin}/_cms/live`).then((response) => response.ok, () => false)) return { origin, stop };
    await new Promise((done) => setTimeout(done, 100));
  }
  await stop();
  throw new Error(`The server on ${origin} didn't start`);
}

const timed = async (url: string, init?: RequestInit) => {
  const at = performance.now();
  const response = await fetch(url, { redirect: "manual", ...init });
  const body = await response.text();
  return { status: response.status, headers: Object.fromEntries(response.headers), body, ms: performance.now() - at };
};
const counts = async (origin: string) => (await (await fetch(`${origin}/_cms/live`)).json()) as { drawing: number; waiting: number };
async function until(check: () => Promise<boolean>) {
  for (const end = Date.now() + 10_000; Date.now() < end; ) {
    if (await check()) return;
    await new Promise((done) => setTimeout(done, 25));
  }
  throw new Error("Never came to pass");
}

test("ADMIT-1, ADMIT-2, ADMIT-3: past two pages drawn and two waiting a page is refused at once; one that waits too long is refused; what needs no drawing, a draft preview and the editor are answered meanwhile", async ({ page }, testInfo) => {
  const run = `${Date.now().toString(36)}${attempt(testInfo)}`;
  const slow = `/slow-${run}`;
  const call = async (name: string, ...args: unknown[]) => ((await (await page.request.post(`/admin/api/${name}`, { headers: { "x-cms-editor": "1" }, data: { args } })).json()) as { value: { id?: string; ok?: boolean } }).value;
  const made = await call("createEntry", "landingPage", { title: `Slow ${run}`, path: slow, blocks: [{ id: "slow", type: "Slow", props: { ms: 2500 } }] });
  await call("publishEntries", [made.id]);
  expect(await call("addRedirect", `/slow-moved-${run}`, slow)).toMatchObject({ ok: true });

  const server = await serve(port(4131), { DATABASE_URL: e2eDatabase("reference", "prod"), CMS_DRAW_LIMIT: "2", CMS_DRAW_QUEUE: "2", CMS_DRAW_WAIT_MS: "700" });
  let editor: APIRequestContext | undefined;
  try {
    const { origin } = server;
    await until(async () => (await fetch(`${origin}/_cms/ready`)).ok);
    // What will be asked while the bounds are full, asked once now: the page is then held, and the stylesheet's address known.
    const about = await timed(`${origin}/about`);
    expect(about.status).toBe(200);
    const sheet = /<link[^>]+href="(\/_cms\/site\.[^"]+\.css)"/.exec(about.body)?.[1] ?? "";
    const script = `/assets/${readdirSync(`${builtDir()}/client/assets`).find((name) => name.endsWith(".js"))}`;
    expect(sheet).toBeTruthy();
    editor = await http.newContext({ baseURL: origin });
    await editor.post("/admin/login", { form: { username: "admin", password: "admin" }, maxRedirects: 0 });

    const drawing = [timed(`${origin}${slow}`), timed(`${origin}${slow}?a=1`)];
    await until(async () => (await counts(origin)).drawing === 2);
    const queued = [timed(`${origin}${slow}?b=1`), timed(`${origin}${slow}?c=1`)];
    await until(async () => (await counts(origin)).waiting === 2);

    // ADMIT-3: alive, and not ready while the queue is full.
    expect((await timed(`${origin}/_cms/live`)).status).toBe(200);
    const notReady = await timed(`${origin}/_cms/ready`);
    expect(notReady.status).toBe(503);
    expect(JSON.parse(notReady.body)).toMatchObject({ ok: false, reason: "full", drawing: 2, waiting: 2 });

    // ADMIT-1: one more page is refused at once, kept by no cache, and says when to ask again.
    const refused = await timed(`${origin}${slow}?d=1`);
    expect(refused.status).toBe(503);
    expect(refused.ms).toBeLessThan(300);
    expect(refused.headers).toMatchObject({ "retry-after": "1", "cache-control": "no-store", "cdn-cache-control": "no-store" });
    expect(refused.body).toContain("Couldn't load this page");

    // ADMIT-2: a page held, a static file, the stylesheet, a missing slash and a stored redirect are answered at once.
    const quick = await Promise.all([timed(`${origin}/about`), timed(`${origin}${script}`), timed(`${origin}${sheet}`), timed(`${origin}/about/`), timed(`${origin}/slow-moved-${run}`)]);
    expect(quick.map((each) => each.status)).toEqual([200, 200, 200, 301, 301]);
    expect(quick[0]!.headers["x-cms-cache"]).toBe("hit");
    expect(quick[4]!.headers.location).toBe(slow);
    for (const each of quick) expect(each.ms).toBeLessThan(300);
    // A draft preview and the editor's calls aren't refused for readers' load.
    const preview = timed(`${origin}${slow}?preview=${createPreviewToken(SECRET, slow)}`);
    const listed = await editor.post("/admin/api/listPages", { headers: { "x-cms-editor": "1" }, data: { args: [] } });
    expect(listed.status()).toBe(200);
    // A preview parameter that isn't the editor's is a reader's page, and is refused like one.
    expect((await timed(`${origin}${slow}?preview=made-up`)).status).toBe(503);

    // The two that waited past 700 ms are refused then, not drawn.
    for (const each of await Promise.all(queued)) {
      expect(each.status).toBe(503);
      expect(each.ms).toBeGreaterThan(600);
      expect(each.ms).toBeLessThan(1500);
    }
    for (const each of await Promise.all(drawing)) expect(each).toMatchObject({ status: 200, body: expect.stringContaining("This block waits") });
    expect((await preview).status).toBe(200);
    expect((await timed(`${origin}/_cms/ready`)).status).toBe(200);
    expect(await counts(origin)).toMatchObject({ drawing: 0, waiting: 0 });
  } finally {
    await editor?.dispose();
    await server.stop();
  }
});

test("ADMIT-3: a process still waiting on its database answers that it is alive, and that it isn't ready", async () => {
  // A database that takes the connection and never answers.
  const silent = createServer(() => undefined);
  await new Promise<void>((done) => silent.listen(port(4133), done));
  const server = await serve(port(4132), { DATABASE_URL: `postgres://cms:cms@localhost:${port(4133)}/silent` });
  try {
    for (let check = 0; check < 3; check++) {
      expect((await timed(`${server.origin}/_cms/live`)).status).toBe(200);
      const ready = await timed(`${server.origin}/_cms/ready`);
      expect(ready.status).toBe(503);
      expect(JSON.parse(ready.body)).toMatchObject({ ok: false, reason: "starting" });
      await new Promise((done) => setTimeout(done, 300));
    }
  } finally {
    await server.stop();
    silent.close();
  }
});
