// SCALE-1: the full import, unattended, with its measurements. Never part of verify: it needs the export archives,
// which are kept out of the repository. "bun run import:full [--reset]" in apps/usafacts.
import { existsSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { createPostgresDb } from "@cms/core/postgres";
import { url } from "../../cms.db";
import { Progress } from "@cms/e2e/progress";

const app = resolve(import.meta.dir, "../..");
const root = resolve(app, "../..");
const newest = (prefix: string) =>
  readdirSync(root)
    .filter((name) => name.startsWith(prefix) && name.endsWith(".zip"))
    .sort()
    .at(-1);
const exported = process.env.BUILDER_EXPORT ?? (newest("builder-export-") ? join(root, newest("builder-export-")!) : undefined);
const assets = process.env.BUILDER_ASSETS ?? (newest("builder-assets-") ? join(root, newest("builder-assets-")!) : undefined);
if (!exported) {
  console.error("No builder-export-<date>.zip in the repository root (or BUILDER_EXPORT). The archives aren't in the repository: put them there.");
  process.exit(1);
}
const progress = new Progress(process.argv.includes("--reset") ? "import:full --reset" : "import:full", 0, { print: console.log });
// The load says "N of M entries" after each batch: that is the run's count.
const ENTRIES = /^\s+(\d+) of (\d+) entries:/;
const run = async (command: string[], phase?: string) => {
  const started = performance.now();
  if (phase) progress.phase(phase);
  const child = Bun.spawn(command, { cwd: app, stdout: "pipe", stderr: "inherit" });
  const decoder = new TextDecoder();
  let rest = "";
  for await (const chunk of child.stdout) {
    const lines = (rest + decoder.decode(chunk, { stream: true })).split("\n");
    rest = lines.pop() ?? "";
    for (const line of lines) {
      console.log(line);
      const counted = ENTRIES.exec(line);
      if (counted) progress.set(Number(counted[1]), Number(counted[2]));
    }
  }
  if (rest) console.log(rest);
  const code = await child.exited;
  if (code !== 0) throw new Error(`${command.join(" ")} exited with ${code}`);
  return Math.round(performance.now() - started);
};

/** A person's saved searches, list columns and layouts: not content, so a reset keeps them. */
interface Preference {
  user_id: string;
  key: string;
  value: unknown;
}
async function readPreferences(): Promise<Preference[]> {
  const db = createPostgresDb(url, { max: 1 });
  try {
    return (await db.query<Preference>("select user_id, key, value from cms_prefs")).rows;
  } catch {
    // No database yet, or one from before preferences were kept.
    return [];
  } finally {
    await db.close();
  }
}

const phases: Record<string, number> = {};
if (process.argv.includes("--reset")) {
  const preferences = await readPreferences();
  phases.reset = await run(["bunx", "cms", "db:reset"], "reset");
  await run(["rm", "-f", ".import/load-state.json"]);
  const db = createPostgresDb(url, { max: 1 });
  try {
    for (const each of preferences) await db.query("insert into cms_prefs (user_id, key, value) values ($1, $2, $3::jsonb)", [each.user_id, each.key, JSON.stringify(each.value)]);
  } finally {
    await db.close();
  }
  console.log(`Kept ${preferences.length} saved preferences (searches, columns, layouts) across the reset.`);
}
// FILES-3: the Builder files fetched since the export (bun run files:fetch), as one more source of library assets.
const fetched = join(app, ".data/builder-files");
const more = existsSync(join(fetched, "assets/download-manifest.json")) ? ["--more-assets", fetched] : [];
phases.load = await run(["bunx", "cms", "import", "builder", "load", exported, ...(assets ? ["--assets", assets] : []), ...more, "--app", "."], "load");
// After the load, so the pages they lead to are there (REDIR-5). A line whose page is missing is reported, not fatal.
phases.redirects = await run(["bunx", "cms", "redirects", "import", "redirects.csv"], "redirects");
progress.phase("measuring");

const report = (await Bun.file(join(app, ".import/load-report.json")).json()) as { phases: Record<string, { ms: number }>; load?: { models: Record<string, unknown>; timings?: Record<string, number>; peakRss?: number; roundTrip: unknown } };
const db = createPostgresDb(url, { max: 1 });
const { rows: tables } = await db.query<{ name: string; rows: string; bytes: string }>(
  "select relname as name, n_live_tup::text as rows, pg_total_relation_size(relid)::text as bytes from pg_stat_user_tables where relname like 'cms_%' order by pg_total_relation_size(relid) desc",
);
const { rows: size } = await db.query<{ bytes: string }>("select pg_database_size(current_database())::text as bytes");
await db.close();
let media = 0;
const walk = (dir: string) => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const stat = statSync(path);
    if (stat.isDirectory()) walk(path);
    else media += stat.size;
  }
};
try {
  walk(join(app, ".data/media"));
} catch {
  media = 0;
}
const scale = {
  measuredAt: new Date().toISOString(),
  export: exported.split("/").at(-1),
  phases: { ...Object.fromEntries(Object.entries(report.phases).map(([name, value]) => [name, value.ms])), ...phases },
  load: { timings: report.load?.timings, peakRss: report.load?.peakRss, models: report.load?.models, roundTrip: report.load?.roundTrip },
  database: { bytes: Number(size[0]!.bytes), tables: Object.fromEntries(tables.map((table) => [table.name, { rows: Number(table.rows), bytes: Number(table.bytes) }])) },
  media: { bytes: media },
};
await Bun.write(join(app, ".import/scale-1.json"), `${JSON.stringify(scale, null, 2)}\n`);
const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;
console.log(`\nSCALE-1: load ${(phases.load / 1000).toFixed(1)} s, peak memory ${mb(report.load?.peakRss ?? 0)}, database ${mb(scale.database.bytes)}, media ${mb(media)}. Written to .import/scale-1.json.`);
progress.finish();
