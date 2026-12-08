import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { analyze } from "./analyze";
import type { ImportConfig } from "./config";
import { EJECTED_MAPPING, ejectApp, GENERATED_CONFIG, GENERATED_MAPPING, SCHEMA_DIR } from "./eject";
import { GENERATOR_VERSION, generate, stampProblems, type GeneratedMapping } from "./generate";
import { emptyState, load, type LoadReport, type LoadState } from "./load";
import type { Analysis, IndexEntry } from "./analyze";
import type { ExportSource } from "./source";

/** Opens the app the way its server does (its config, database, migrations and media folder), and loads into it. */
async function loadIntoApp(app: string, mapping: GeneratedMapping, source: ExportSource, assets: ExportSource | undefined, more: readonly ExportSource[], analysis: Analysis, index: IndexEntry[], options: { models?: string[]; dangling: "null" | "stub"; overwriteEdits?: boolean; purgeEverything?: boolean; site?: import("./links").SiteOptions; fromBlocks?: import("./config").ImportConfig["fromBlocks"]; fieldGroups?: import("./config").ImportConfig["fieldGroups"]; fold?: import("./config").ImportConfig["fold"]; renamedValues?: import("./config").ImportConfig["renamedValues"]; fill?: import("./config").ImportConfig["fill"]; unwrap?: import("./config").ImportConfig["unwrap"]; leaveOut?: import("./config").ImportConfig["leaveOut"]; discard?: import("./config").ImportConfig["discard"]; regions?: import("./config").ImportConfig["regions"]; merge?: import("./config").ImportConfig["merge"]; dropUnreferenced?: import("./config").ImportConfig["dropUnreferenced"] }, out: string, media: string, scratch = false): Promise<LoadReport> {
  const { createCms } = await import("@cms/core/server");
  const { migrate } = await import("@cms/core/migrate");
  const { createAssetLibrary, fileStorage, openStorage, sharpTransformer } = await import("@cms/core/assets");
  const config = ((await import(join(app, "cms.config.ts"))) as { default: import("@cms/core").CmsConfig }).default;
  const openDb = ((await import(join(app, "cms.db.ts"))) as { default: () => Promise<import("@cms/core").Db> }).default;
  const migrations = ((await import(join(app, "migrations/index.ts"))) as { default: import("@cms/core/migrate").Migration[] }).default;
  const db = await openDb();
  try {
    await migrate(db, config, migrations);
    const cms = createCms({ config, db, migrations });
    // The site's store (BLOB-1), and a dry run's own folder.
    const storage = scratch ? fileStorage({ dir: media, baseUrl: "/media" }) : await openStorage("media", { dir: media, baseUrl: "/media" });
    const library = createAssetLibrary({ cms, storage, transformer: sharpTransformer() });
    const statePath = join(out, "load-state.json");
    const state = existsSync(statePath) ? ((await Bun.file(statePath).json()) as LoadState) : emptyState();
    try {
      return await load(source, { cms, mapping, analysis, index, state, library, ...(assets ? { assets: { source: assets, library, ...(more.length > 0 ? { more } : {}) } } : {}), ...options, log: (line) => console.log(line) });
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
import { audit, auditText, type AuditReport } from "./audit";
import type { BuilderComponent, BuilderModel } from "./builder";

/** Builder's own components it offers in every model, which stay offered here (OFFER-2): its raw HTML block. */
const BUILDER_OFFERS = ["Custom Code"];

/** Whether the app's code, beside its schema, names a key as a property: a hint for the audit's undeclared keys. */
async function readsOf(app: string): Promise<(key: string) => boolean> {
  const glob = new Bun.Glob("src/**/*.{ts,tsx}");
  const texts: string[] = [];
  for await (const path of glob.scan({ cwd: app })) if (!path.startsWith("src/schema/") && !path.startsWith("src/generated/")) texts.push(await Bun.file(join(app, path)).text());
  const all = texts.join("\n");
  return (key) => new RegExp(`\\.${key.replace(/[^\w$]/g, "")}\\b|\\[["']${key.replace(/[^\w$ -]/g, "")}["']\\]`).test(all);
}

/**
 * AUDIT-1, AUDIT-2: the import checked against Builder, written beside the import's reports; with the database's
 * content when `withContent`, after a load.
 */
async function auditApp(app: string, source: ExportSource, analysis: Analysis, mapping: GeneratedMapping, config: ImportConfig, out: string, withContent: boolean, refused?: Record<string, number>): Promise<AuditReport & { file: string }> {
  const json = async <T>(path: string, fallback: T) => ((await source.has(path)) ? (JSON.parse(await source.text(path)) as T) : fallback);
  const registry = await json<BuilderComponent[]>("schema/components-registry.json", []);
  const models = await json<BuilderModel[]>("schema/models.json", []);
  const cmsConfig = ((await import(join(app, "cms.config.ts"))) as { default: import("@cms/core").CmsConfig }).default;
  let facts;
  if (withContent) {
    const { readAuditFacts } = await import("./audit-db");
    const openDb = ((await import(join(app, "cms.db.ts"))) as { default: () => Promise<import("@cms/core").Db> }).default;
    const db = await openDb();
    try {
      facts = await readAuditFacts(db, cmsConfig);
    } finally {
      await db.close();
    }
  }
  const report = audit({ registry, models, config: cmsConfig, mapping, analysis, ...(facts ? { facts } : {}), ...(refused ? { refused } : {}), reads: await readsOf(app), builtIns: BUILDER_OFFERS, ...(config.accept ? { accept: config.accept } : {}) });
  await mkdir(out, { recursive: true });
  const file = join(out, "audit.md");
  await Bun.write(file, auditText(report));
  await Bun.write(join(out, "audit.json"), `${JSON.stringify(report, null, 2)}\n`);
  return { ...report, file };
}
const auditLine = (report: AuditReport & { file: string }) => `Checked against Builder: ${report.differences.length} differences, ${report.notAccepted} not accepted, ${report.accepted} accepted. The list: ${report.file}.`;
import { parseRedirects } from "./links";

/** The mapping an app loads by: the one eject left beside its schema, or the generated one. */
const mappingFile = (app: string) => (existsSync(join(app, EJECTED_MAPPING)) ? EJECTED_MAPPING : GENERATED_MAPPING);

/** The symbol model: import.config.ts's choice, or else the model the app's mapping makes fragments of (which eject keeps). */
async function symbolModelOf(app: string, config: ImportConfig): Promise<{ symbolModel?: string }> {
  if (config.symbolModel) return { symbolModel: config.symbolModel };
  const file = join(app, mappingFile(app));
  if (!existsSync(file)) return {};
  const mapping = (await Bun.file(file).json()) as GeneratedMapping;
  const symbolModel = Object.entries(mapping.models).find(([, type]) => type === "fragment")?.[0];
  return symbolModel ? { symbolModel } : {};
}

export const usage = `Usage: cms import builder <command> [export] [options]

Commands
  analyze <export>     Read the export (a zip or its extracted folder) and write the inventory and gap report
  generate <export>    Write the schema and components into <app>/src/generated, by <app>/import.config.ts
  eject <export>       Make the generated schema <app>/src/schema, source kept by hand, with import.config.ts's choices in it
  load <export>        Transform and load the content into the app's database, by its mapping (generated, or kept by eject)
  audit <export>       Check what the import made against Builder: inputs, choices, stored values, undeclared keys,
                       what Insert offers and unused components. load and generate run it too
  report               Show the last phase's report

Options
  --assets <zip|dir>   The archive with the asset files
  --more-assets <dir>  A folder laid out as the archive (assets/download-manifest.json, assets/files/) of files fetched since
  --app <dir>          The app the import is for (default .). The report goes in <app>/.import, which is never committed
  --models <a,b,…>     load: these models only, in dependency order
  --dangling stub      load: make stub entries for references to entries the export doesn't have, instead of dropping them
  --overwrite-edits    load: replace (or remove) entries edited in the CMS since their import, which are otherwise kept and reported
  --purge-everything   load: ask the CDN for one full purge, in place of the purges of what the import changed
  --scratch <dir>      For a dry run: the report, the load state and the media files go in <dir>, not in <app>/.import
                       and <app>/.data/media. The database is still the app's: point DATABASE_URL at a scratch one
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
  const scratch = flag("scratch");
  const out = scratch ? resolve(scratch) : join(resolve(flag("app") ?? "."), ".import");
  const media = scratch ? join(resolve(scratch), "media") : join(resolve(flag("app") ?? "."), ".data/media");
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
    const more = flag("more-assets") ? [openExport(flag("more-assets")!)] : [];
    if (command === "analyze") {
      const started = performance.now();
      const app = resolve(flag("app") ?? ".");
      const { config } = await configOf(app);
      const { analysis, index } = await analyze(source, { ...(assets ? { assets } : {}), ...(await symbolModelOf(app, config)), onModel: (model, entries) => console.log(`  ${model}: ${entries}`) });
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
      if (existsSync(join(app, EJECTED_MAPPING))) {
        console.error(`${app} is ejected: its schema is ${SCHEMA_DIR}, kept by hand, which "generate" would overwrite. Change the schema there, with a migration.`);
        return 1;
      }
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
      // The app's config reads the generated schema; an app that has none yet isn't checked.
      const checked = existsSync(join(app, "cms.config.ts")) ? await auditApp(app, source, analysis, (await Bun.file(join(app, GENERATED_MAPPING)).json()) as GeneratedMapping, config, out, false).catch((error: Error) => error) : undefined;
      if (checked && !(checked instanceof Error)) report.audit = { differences: checked.differences.length, accepted: checked.accepted, notAccepted: checked.notAccepted, file: checked.file };
      await writeReport(out, "generate", report);
      console.log(summarize(report));
      if (checked instanceof Error) console.log(`Couldn't check the schema against Builder: ${checked.message}`);
      else if (checked) console.log(auditLine(checked));
      return 0;
    }
    if (command === "eject") {
      const app = resolve(flag("app") ?? ".");
      if (existsSync(join(app, EJECTED_MAPPING))) {
        console.error(`${app} is ejected already: its schema is ${SCHEMA_DIR}.`);
        return 1;
      }
      if (!existsSync(join(app, GENERATED_CONFIG)) || !existsSync(join(app, GENERATED_MAPPING))) {
        console.error(`No generated app at ${app}: "eject" needs its ${GENERATED_CONFIG} and ${GENERATED_MAPPING}. Run "generate" first.`);
        return 1;
      }
      if (existsSync(join(app, SCHEMA_DIR))) {
        console.error(`${join(app, SCHEMA_DIR)} exists: eject writes the schema there, and doesn't overwrite anything.`);
        return 1;
      }
      const { config, hash } = await configOf(app);
      const { analysis, index } = await analyze(source, config.symbolModel ? { symbolModel: config.symbolModel } : {});
      // The schema ejected is the one the app has: generated from this export, this import.config.ts and this generator.
      const mapping = (await Bun.file(join(app, GENERATED_MAPPING)).json()) as GeneratedMapping;
      const problems = stampProblems(mapping.stamp, { exportedAt: analysis.export.generatedAt ?? null, configHash: hash, generator: GENERATOR_VERSION });
      if (problems.length > 0) {
        console.error(`The generated schema doesn't match: ${problems.join("; ")}. Run "cms import builder generate" again, then eject.`);
        return 1;
      }
      const { files } = await generate(source, config, { analysis, index }, { eject: true });
      const done = await ejectApp(app, files);
      for (const path of done.written) console.log(`Wrote ${join(app, path)}.`);
      for (const path of done.rewritten) console.log(`Pointed ${join(app, path)} at ${SCHEMA_DIR}.`);
      for (const path of done.removed) console.log(`Removed ${join(app, path)}.`);
      if (done.mentions.length > 0) console.log(`These still mention src/generated or import.config.ts, which are gone: ${done.mentions.join(", ")}.`);
      return 0;
    }
    if (command === "load") {
      const app = resolve(flag("app") ?? ".");
      const mappingPath = mappingFile(app);
      if (!existsSync(join(app, "cms.config.ts")) || !existsSync(join(app, mappingPath))) {
        console.error(`No generated app at ${app}: "load" needs its cms.config.ts and ${GENERATED_MAPPING}. Run "generate" first.`);
        return 1;
      }
      const { config, hash } = await configOf(app);
      const mapping = (await Bun.file(join(app, mappingPath)).json()) as GeneratedMapping;
      const started = performance.now();
      const { analysis, index } = await analyze(source, await symbolModelOf(app, config));
      // ONE-4: the mapping is for this export, this import.config.ts and this generator, or the load doesn't start.
      // OWN-6: an ejected one is for this export or an earlier one.
      const exportedAt = analysis.export.generatedAt ?? null;
      const problems = stampProblems(mapping.stamp, { exportedAt, configHash: hash, generator: GENERATOR_VERSION });
      if (problems.length > 0) {
        console.error(`The ${mapping.stamp?.ejected ? "ejected" : "generated"} mapping doesn't match: ${problems.join("; ")}. ${mapping.stamp?.ejected ? "Load a later export." : 'Run "cms import builder generate" again.'}`);
        return 1;
      }
      if (mapping.stamp?.ejected && mapping.stamp.exportedAt !== exportedAt) console.log(`The schema was ejected from the export of ${mapping.stamp.exportedAt ?? "an undated export"}: what this one has that it doesn't is reported.`);
      const analyzed = performance.now();
      // LINK-3: the site's hosts, and the redirects it registers, from the app's import settings.
      const site = config.site
        ? { hosts: config.site.hosts, previewHosts: config.site.previewHosts ?? [], redirects: config.site.redirects && existsSync(join(app, config.site.redirects)) ? parseRedirects(await Bun.file(join(app, config.site.redirects)).text()) : new Map<string, string>() }
        : undefined;
      const loaded = await loadIntoApp(app, mapping, source, assets, more, analysis, index, { ...(site ? { site } : {}), ...(config.fromBlocks ? { fromBlocks: config.fromBlocks } : {}), ...(config.fieldGroups ? { fieldGroups: config.fieldGroups } : {}), ...(config.fold ? { fold: config.fold } : {}), ...(config.renamedValues ? { renamedValues: config.renamedValues } : {}), ...(config.fill ? { fill: config.fill } : {}), ...(config.unwrap ? { unwrap: config.unwrap } : {}), ...(config.leaveOut ? { leaveOut: config.leaveOut } : {}), ...(config.discard ? { discard: config.discard } : {}), ...(config.regions ? { regions: config.regions } : {}), ...(config.merge ? { merge: config.merge } : {}), ...(config.dropUnreferenced ? { dropUnreferenced: config.dropUnreferenced } : {}), ...(flag("models") ? { models: flag("models")!.split(",").map((name) => name.trim()).filter(Boolean) } : {}), dangling: flag("dangling") === "stub" ? "stub" : "null", ...(args.includes("--overwrite-edits") ? { overwriteEdits: true } : {}), ...(args.includes("--purge-everything") ? { purgeEverything: true } : {}) }, out, media, Boolean(scratch));
      const report = { ...reportFromAnalysis(analysis, analyzed - started), load: loaded };
      report.phases.load = { ms: Math.round(performance.now() - analyzed) };
      for (const [name, counts] of Object.entries(loaded.models)) report.models[name] = { kind: report.models[name]?.kind ?? "", read: counts.read, loaded: counts.loaded + counts.unchanged, skipped: counts.skipped };
      Object.assign(report.issues, loaded.issues);
      const refused = Object.fromEntries(Object.entries(loaded.issues).flatMap(([id, issue]) => (id.startsWith("entry.refused.") ? [[id.slice("entry.refused.".length), issue.count]] : [])));
      const checked = await auditApp(app, source, analysis, mapping, config, out, true, refused);
      report.audit = { differences: checked.differences.length, accepted: checked.accepted, notAccepted: checked.notAccepted, file: checked.file };
      await writeReport(out, "load", report);
      console.log(summarize(report));
      console.log(auditLine(checked));
      return 0;
    }
    if (command === "audit") {
      const app = resolve(flag("app") ?? ".");
      const mappingPath = mappingFile(app);
      if (!existsSync(join(app, "cms.config.ts")) || !existsSync(join(app, mappingPath))) {
        console.error(`No generated app at ${app}: "audit" needs its cms.config.ts and ${GENERATED_MAPPING}. Run "generate" first.`);
        return 1;
      }
      const { config } = await configOf(app);
      const { analysis } = await analyze(source, await symbolModelOf(app, config));
      const checked = await auditApp(app, source, analysis, (await Bun.file(join(app, mappingPath)).json()) as GeneratedMapping, config, out, !args.includes("--no-content"));
      console.log(auditLine(checked));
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
