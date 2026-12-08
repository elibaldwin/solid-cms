import { instrument } from "@cms/core";
import { createCms } from "@cms/core/server";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import config from "../cms.config";
import openDb from "../cms.db";
import migrations from "../migrations";
import { seedNews } from "../src/seed";
import { mediaLibrary } from "@cms/host/site";
import { islands, pages } from "../e2e/pages";

// Section 7 of the v2 spec, for the newspaper: page reads and a list query on Postgres and on PGlite, and what each
// page type weighs. Run after "bun run db:reset" and "bun run build":   bun scripts/measure.ts
const PORT = 4340;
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
  out.findSectionPage = await time(50, () => cms.find("article", { where: { "section.title": "Coast & Climate" }, orderBy: { publishedAt: "desc" }, limit: 12, select: { title: true, path: true, section: { title: true } } }));
  return out;
}

const postgres = instrument(await openDb());
const onPostgres = await reads(createCms({ config, db: postgres.db, migrations }), postgres.log);
await postgres.db.close();

const { createPgliteDb } = await import("@cms/core/pglite");
const { migrate } = await import("@cms/core/migrate");
const lite = instrument(await createPgliteDb());
await migrate(lite.db, config, migrations);
const liteCms = createCms({ config, db: lite.db, migrations });
await seedNews(liteCms, mediaLibrary(liteCms, ".data/media/measure-pglite"));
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

const result = { measuredAt: new Date().toISOString(), islands, postgres: onPostgres, pglite: onPglite, weights };
await mkdir("measurements", { recursive: true });
await writeFile("measurements/news.json", `${JSON.stringify(result, null, 2)}\n`);
console.log(JSON.stringify(result, null, 2));
