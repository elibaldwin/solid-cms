import { instrument } from "@cms/core";
import { createCms } from "@cms/core/server";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import config from "../cms.config";
import openDb from "../cms.db";
import migrations from "../migrations";
import { seedStore } from "../src/seed";
import { startCommerce } from "../commerce/server";
import { mediaLibrary } from "@cms/host/site";
import { islands, pages } from "../e2e/pages";

// Section 7 of the v2 spec, for the store: page reads and a list query on Postgres and on PGlite, and what each
// page type weighs. Run after "bun run db:reset" and "bun run build":   bun scripts/measure.ts
const PORT = 4345;
// The platform the pages read prices from, on a port of its own; every read below is also one call to it.
const commerce = startCommerce(4397);
process.env.COMMERCE_URL = `http://localhost:${commerce.port}`;
const { commerceSource } = await import("../src/server/commerce");
const sources = { commerce: commerceSource };
const stats = (samples: number[]) => {
  const sorted = [...samples].sort((a, b) => a - b);
  const at = (q: number) => Number(sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]!.toFixed(2));
  return { p50: at(0.5), p95: at(0.95), runs: sorted.length };
};
async function time(runs: number, work: () => Promise<unknown>) {
  for (let warm = 0; warm < 5; warm++) await work();
  const samples: number[] = [];
  for (let run = 0; run < runs; run++) {
    const started = performance.now();
    await work();
    samples.push(performance.now() - started);
  }
  return stats(samples);
}
const globals = { settings: { type: "siteSettings", select: { siteName: true, header: { name: true }, footer: { name: true } } } } as const;

async function reads(cms: ReturnType<typeof createCms>, log: { count: number; reset(): void }) {
  const out: Record<string, unknown> = {};
  for (const { type, path } of pages) {
    log.reset();
    await cms.fetchPage(path, { globals });
    out[type] = { roundTrips: log.count, ...(await time(50, () => cms.fetchPage(path, { globals }))) };
  }
  out.findCollectionPage = await time(50, () => cms.find("product", { where: { "collection.title": "Outerwear" }, orderBy: { weight: "asc" }, limit: 12, select: { title: true, path: true, weight: true } }));
  return out;
}

const postgres = instrument(await openDb());
const onPostgres = await reads(createCms({ config, db: postgres.db, migrations, sources }), postgres.log);
await postgres.db.close();

const { createPgliteDb } = await import("@cms/core/pglite");
const { migrate } = await import("@cms/core/migrate");
const lite = instrument(await createPgliteDb());
await migrate(lite.db, config, migrations);
const liteCms = createCms({ config, db: lite.db, migrations, sources });
await seedStore(liteCms, mediaLibrary(liteCms, ".data/media/measure-pglite"));
const onPglite = await reads(liteCms, lite.log);
await lite.db.close();

// What each page type sends: its HTML, and the scripts it loads (the client entry and its islands' chunks).
type Manifest = Record<string, { file: string; imports?: string[] }>;
const manifest = JSON.parse(await readFile("dist/client/.vite/manifest.json", "utf8")) as Manifest;
const closure = (keys: string[]) => {
  const seen = new Set<string>();
  const stack = [...keys];
  while (stack.length > 0) {
    const entry = manifest[stack.pop()!];
    if (!entry || seen.has(entry.file)) continue;
    seen.add(entry.file);
    stack.push(...(entry.imports ?? []));
  }
  return seen;
};
const server = Bun.spawn(["bun", "dist/server/node.js"], { env: { ...process.env, PORT: String(PORT), CMS_STOP_GRACE_MS: "0" }, stdout: "ignore", stderr: "inherit" });
const quit = () => commerce.stop(true);
for (let attempt = 0; attempt < 100 && !(await fetch(`http://localhost:${PORT}/`).then((response) => response.ok, () => false)); attempt++) await Bun.sleep(200);
const weights: Record<string, unknown> = {};
for (const { type, path, interactive } of pages) {
  const html = await (await fetch(`http://localhost:${PORT}${path}`)).text();
  const files = interactive.length > 0 ? closure(["src/entry-client.tsx", ...interactive.map((name) => `src/components/${name}.tsx`)]) : new Set<string>();
  let raw = 0;
  let gzip = 0;
  for (const file of files) {
    const bytes = await readFile(`dist/client/${file}`);
    raw += bytes.length;
    gzip += Bun.gzipSync(bytes).length;
  }
  weights[type] = { html: html.length, htmlGzip: Bun.gzipSync(Buffer.from(html)).length, js: raw, jsGzip: gzip, islands: interactive };
}
server.kill();
await quit();

const result = { measuredAt: new Date().toISOString(), islands, postgres: onPostgres, pglite: onPglite, weights };
await mkdir("measurements", { recursive: true });
await writeFile("measurements/store.json", `${JSON.stringify(result, null, 2)}\n`);
console.log(JSON.stringify(result, null, 2));
