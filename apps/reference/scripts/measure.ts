import { instrument, walkBlocks } from "@cms/core";
import { createCms } from "@cms/core/server";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import config from "../cms.config";
import migrations from "../migrations";
import { target } from "./target";

// QUAL-1 measurements that need no browser: reading published pages, queries, full page responses and bundle sizes.
// Run after "bun run seed:large" and "bun run build":   bun scripts/measure.ts
// MEASURE_DB=pglite takes the same measurements on PGlite (seed it the same way first).
const PORT = 4310;

const stats = (samples: number[]) => {
  const sorted = [...samples].sort((a, b) => a - b);
  const at = (q: number) => Number(sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]!.toFixed(2));
  return { median: at(0.5), p95: at(0.95), min: at(0), runs: sorted.length };
};
async function time(runs: number, work: (run: number) => Promise<unknown>) {
  const samples: number[] = [];
  for (let run = 0; run < runs; run++) {
    const started = performance.now();
    await work(run);
    samples.push(performance.now() - started);
  }
  return stats(samples);
}

// 1. The data layer, on the large dataset.
const raw = await target.open();
const { db, log } = instrument(raw);
const cms = createCms({ config, db, migrations });
if ((await raw.query("select 1 from cms_entries where id = 'gen-large'").catch(() => ({ rows: [] }))).rows.length === 0) throw new Error('No large dataset. Run "bun run seed:large" first.');
const counts = Object.fromEntries(await Promise.all([...config.types.keys()].map(async (type) => [type, await cms.count(type)] as const)));
const large = await cms.fetchPage("/large");
log.reset();
await cms.fetchPage("/large");
const nested = await cms.fetchPage("/fragments-nested");
log.reset();
await cms.fetchPage("/fragments-nested");
const fragmentTrips = log.count;
const data = {
  entries: counts,
  largePage: { blocks: [...walkBlocks(large.page?.blocks ?? [])].length, dependencies: large.deps.length, roundTrips: log.count },
  fetchLargePageMs: await time(30, () => cms.fetchPage("/large")),
  fetchTypicalPageMs: await time(60, (run) => cms.fetchPage(`/generated/${run}`)),
  // The cost of fragments: thirty places of a fragment that nests two more, against the same 300 blocks written out.
  fragments: {
    blocksShown: [...walkBlocks(nested.page?.blocks ?? [])].filter((block) => block.type !== "Fragment").length,
    instances: [...walkBlocks(nested.page?.blocks ?? [])].filter((block) => block.type === "Fragment").length,
    roundTrips: fragmentTrips,
    fetchNestedMs: await time(60, () => cms.fetchPage("/fragments-nested")),
    fetchInlinedMs: await time(60, () => cms.fetchPage("/fragments-inlined")),
  },
  findProductsInCategoryByPriceMs: await time(60, (run) =>
    cms.find("product", { where: { "category.slug": `category-${run % 40}` }, orderBy: { price: "asc" }, limit: 20, select: { name: true, price: true, category: { name: true } } }),
  ),
};
await raw.close();

// 2. Whole responses from the built server: a first request renders the page, a repeat is served from the host's tagged cache.
const server = Bun.spawn(["bun", "dist/server/node.js"], { env: { ...process.env, PORT: String(PORT), CMS_STOP_GRACE_MS: "0", ...target.env }, stdout: "ignore", stderr: "inherit" });
const origin = `http://localhost:${PORT}`;
for (let attempt = 0; attempt < 100; attempt++) {
  if (await fetch(`${origin}/about`).then((response) => response.ok, () => false)) break;
  await Bun.sleep(200);
}
const get = async (path: string) => {
  const response = await fetch(origin + path);
  const body = await response.text();
  return { cache: response.headers.get("x-cms-cache"), bytes: body.length };
};
const firstLarge = performance.now();
const largeResponse = await get("/large");
const http = {
  largePageFirstRenderMs: Number((performance.now() - firstLarge).toFixed(2)),
  largePageHtmlBytes: largeResponse.bytes,
  typicalPageRenderMs: await time(60, (run) => get(`/generated/${run + 100}`)),
  cachedPageMs: await time(60, () => get("/large")),
  // Whole responses, uncached: a draft preview token isn't needed, a query string the cache doesn't know is enough to miss it.
  fragmentsNestedBytes: (await get("/fragments-nested")).bytes,
  fragmentsInlinedBytes: (await get("/fragments-inlined")).bytes,
};
server.kill();

// 3. Bundle sizes from the build: what a published page with islands loads, and what the editor and preview load.
type Manifest = Record<string, { file: string; imports?: string[]; isEntry?: boolean; name?: string }>;
const manifestOf = async (file: string) => JSON.parse(await readFile(file, "utf8")) as Manifest;
async function closure(manifest: Manifest, key: string, seen = new Set<string>()): Promise<{ raw: number; gzip: number; files: number }> {
  const stack = [key];
  while (stack.length > 0) {
    const entry = manifest[stack.pop()!];
    if (!entry || seen.has(entry.file)) continue;
    seen.add(entry.file);
    stack.push(...(entry.imports ?? []));
  }
  let rawBytes = 0;
  let gzipBytes = 0;
  for (const name of seen) {
    const bytes = await readFile(`dist/client/${name}`);
    rawBytes += bytes.length;
    gzipBytes += Bun.gzipSync(bytes).length;
  }
  return { raw: rawBytes, gzip: gzipBytes, files: seen.size };
}
const site = await manifestOf("dist/client/.vite/manifest.json");
const admin = await manifestOf("dist/client/.vite/admin-manifest.json");
const entryKey = (manifest: Manifest, name: string) => Object.keys(manifest).find((key) => manifest[key]!.isEntry && manifest[key]!.name === name)!;
const bundles = {
  publishedPageBaseline: await closure(site, "src/entry-client.tsx"),
  editor: await closure(admin, entryKey(admin, "editor")),
  previewBeforeComponents: await closure(admin, entryKey(admin, "preview")),
};

const result = { measuredAt: new Date().toISOString(), database: target.label, data, http, bundles };
await mkdir("measurements", { recursive: true });
await writeFile(`measurements/server.${target.name}.json`, `${JSON.stringify(result, null, 2)}\n`);
console.log(JSON.stringify(result, null, 2));
