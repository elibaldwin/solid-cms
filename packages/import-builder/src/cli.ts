import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { analyze } from "./analyze";
import type { ImportConfig } from "./config";
import { GENERATOR_VERSION, generate, stampProblems, type GeneratedMapping } from "./generate";
import { emptyState, load, type LoadReport, type LoadState } from "./load";
import type { Analysis, IndexEntry } from "./analyze";
import type { ExportSource } from "./source";

/** Opens the app the way its server does (its config, database, migrations and media folder), and loads into it. */
async function loadIntoApp(app: string, source: ExportSource, assets: ExportSource | undefined, analysis: Analysis, index: IndexEntry[], options: { models?: string[]; dangling: "null" | "stub"; overwriteEdits?: boolean }, out: string): Promise<LoadReport> {
  const { createCms } = await import("@cms/core/server");
  const { migrate } = await import("@cms/core/migrate");
  const { createAssetLibrary, fileStorage, sharpTransformer } = await import("@cms/core/assets");
  const config = ((await import(join(app, "cms.config.ts"))) as { default: import("@cms/core").CmsConfig }).default;
  const openDb = ((await import(join(app, "cms.db.ts"))) as { default: () => Promise<import("@cms/core").Db> }).default;
  const migrations = ((await import(join(app, "migrations/index.ts"))) as { default: import("@cms/core/migrate").Migration[] }).default;
  const mapping = (await Bun.file(join(app, "src/generated/mapping.json")).json()) as import("./generate").GeneratedMapping;
  const db = await openDb();
  try {
    await migrate(db, config, migrations);
    const cms = createCms({ config, db, migrations });
    const library = createAssetLibrary({ cms, storage: fileStorage({ dir: join(app, ".data/media"), baseUrl: "/media" }), transformer: sharpTransformer() });
    const statePath = join(out, "load-state.json");
    const state = existsSync(statePath) ? ((await Bun.file(statePath).json()) as LoadState) : emptyState();
    try {
      return await load(source, { cms, mapping, analysis, index, state, library, ...(assets ? { assets: { source: assets, library } } : {}), ...options, log: (line) => console.log(line) });
    } finally {
      await mkdir(out, { recursive: true });
      await Bun.write(statePath, `${JSON.stringify(state, null, 2)}\n`);
    }
  } finally {
    await db.close();
  }
}
import { addGenerateIssues, PHASES, readReport, reportFile, summarize, writeReport, reportFromAnalysis } from "./report";

/** import.config.ts as the mapping's stamp records it: a hash of its text, or nothing when the app has none. */
async function configOf(app: string): Promise<{ config: ImportConfig; hash: string | null }> {
  const file = join(app, "import.config.ts");
  if (!existsSync(file)) return { config: {}, hash: null };
  const text = await Bun.file(file).text();
  return { config: ((await import(file)) as { default: ImportConfig }).default, hash: new Bun.CryptoHasher("sha256").update(text).digest("hex").slice(0, 16) };
}
import { MissingExportError, openExport } from "./source";

export const usage = `Usage: cms import builder <command> [export] [options]

Commands
  analyze <export>     Read the export (a zip or its extracted folder) and write the inventory and gap report
  generate <export>    Write the schema and components into <app>/src/generated, by <app>/import.config.ts
  load <export>        Transform and load the content into the app's database, by its generated mapping
  report               Show the last phase's report

Options
  --assets <zip|dir>   The archive with the asset files
  --app <dir>          The app the import is for (default .). The report goes in <app>/.import, which is never committed
  --models <a,b,…>     load: these models only, in dependency order
  --dangling stub      load: make stub entries for references to entries the export doesn't have, instead of dropping them
  --overwrite-edits    load: replace (or remove) entries edited in the CMS since their import, which are otherwise kept and reported
`;

/** `cms import builder …`. Returns the exit code. */
export async function run(args: readonly string[]): Promise<number> {
  const [importer, command, location] = args;
  const flag = (name: string) => {
    const at = args.indexOf(`--${name}`);
    return at >= 0 ? args[at + 1] : undefined;
  };
  if (importer !== "builder" || !command || args.includes("--help")) {
    console.log(usage);
    return importer === "builder" && args.includes("--help") ? 0 : 1;
  }
  const out = join(resolve(flag("app") ?? "."), ".import");
  try {
    if (command === "report") {
      // The phase that ran last.
      const written = PHASES.filter((phase) => existsSync(join(out, reportFile(phase)))).sort((a, b) => Bun.file(join(out, reportFile(b))).lastModified - Bun.file(join(out, reportFile(a))).lastModified);
      if (!written[0]) {
        console.error(`No report in ${out}. Run "cms import builder analyze <export>" first.`);
        return 1;
      }
      console.log(summarize(await readReport(out, written[0])));
      return 0;
    }
    if (!location || location.startsWith("--")) {
      console.error(`"${command}" needs the export: a builder-export-<date>.zip or its extracted folder.`);
      return 1;
    }
    const source = openExport(location);
    const assets = flag("assets") ? openExport(flag("assets")!) : undefined;
    if (command === "analyze") {
      const started = performance.now();
      const { config } = await configOf(resolve(flag("app") ?? "."));
      const { analysis, index } = await analyze(source, { ...(assets ? { assets } : {}), ...(config.symbolModel ? { symbolModel: config.symbolModel } : {}), onModel: (model, entries) => console.log(`  ${model}: ${entries}`) });
      await mkdir(out, { recursive: true });
      await Bun.write(join(out, "index.ndjson.gz"), Bun.gzipSync(new TextEncoder().encode(index.map((entry) => JSON.stringify(entry)).join("\n"))));
      const report = reportFromAnalysis(analysis, performance.now() - started);
      await writeReport(out, "analyze", report);
      console.log(summarize(report));
      console.log(`Wrote ${join(out, reportFile("analyze"))}.`);
      return 0;
    }
    if (command === "generate") {
      const app = resolve(flag("app") ?? ".");
      const { config, hash } = await configOf(app);
      const started = performance.now();
      const { analysis, index } = await analyze(source, config.symbolModel ? { symbolModel: config.symbolModel } : {});
      const analyzed = performance.now();
      const { files, report: generated } = await generate(source, config, { analysis, index }, hash ? { configHash: hash } : {});
      for (const [path, text] of Object.entries(files)) {
        await mkdir(dirname(join(app, path)), { recursive: true });
        await Bun.write(join(app, path), text);
        console.log(`Wrote ${join(app, path)}.`);
      }
      const report = { ...reportFromAnalysis(analysis, analyzed - started), generate: generated };
      report.phases.generate = { ms: Math.round(performance.now() - analyzed) };
      addGenerateIssues(report);
      await writeReport(out, "generate", report);
      console.log(summarize(report));
      return 0;
    }
    if (command === "load") {
      const app = resolve(flag("app") ?? ".");
      if (!existsSync(join(app, "cms.config.ts")) || !existsSync(join(app, "src/generated/mapping.json"))) {
        console.error(`No generated app at ${app}: "load" needs its cms.config.ts and src/generated/mapping.json. Run "generate" first.`);
        return 1;
      }
      const { config, hash } = await configOf(app);
      const started = performance.now();
      const { analysis, index } = await analyze(source, config.symbolModel ? { symbolModel: config.symbolModel } : {});
      // ONE-4: the mapping is for this export, this import.config.ts and this generator, or the load doesn't start.
      const mapping = (await Bun.file(join(app, "src/generated/mapping.json")).json()) as GeneratedMapping;
      const problems = stampProblems(mapping.stamp, { exportedAt: analysis.export.generatedAt ?? null, configHash: hash, generator: GENERATOR_VERSION });
      if (problems.length > 0) {
        console.error(`The generated mapping doesn't match: ${problems.join("; ")}. Run "cms import builder generate" again.`);
        return 1;
      }
      const analyzed = performance.now();
      const loaded = await loadIntoApp(app, source, assets, analysis, index, { ...(flag("models") ? { models: flag("models")!.split(",").map((name) => name.trim()).filter(Boolean) } : {}), dangling: flag("dangling") === "stub" ? "stub" : "null", ...(args.includes("--overwrite-edits") ? { overwriteEdits: true } : {}) }, out);
      const report = { ...reportFromAnalysis(analysis, analyzed - started), load: loaded };
      report.phases.load = { ms: Math.round(performance.now() - analyzed) };
      for (const [name, counts] of Object.entries(loaded.models)) report.models[name] = { kind: report.models[name]?.kind ?? "", read: counts.read, loaded: counts.loaded + counts.unchanged, skipped: counts.skipped };
      Object.assign(report.issues, loaded.issues);
      await writeReport(out, "load", report);
      console.log(summarize(report));
      return 0;
    }
    console.log(usage);
    return 1;
  } catch (error) {
    if (error instanceof MissingExportError) {
      console.error(error.message);
      return 1;
    }
    throw error;
  }
}
