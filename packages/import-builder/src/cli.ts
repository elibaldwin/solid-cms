import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { analyze } from "./analyze";
import type { ImportConfig } from "./config";
import { generate } from "./generate";
import { addGenerateIssues, readReport, summarize, writeReport, REPORT_FILE, reportFromAnalysis } from "./report";
import { MissingExportError, openExport } from "./source";

export const usage = `Usage: cms import builder <command> [export] [options]

Commands
  analyze <export>     Read the export (a zip or its extracted folder) and write the inventory and gap report
  generate <export>    Write the schema and components into <app>/src/generated, by <app>/import.config.ts
  load <export>        Transform and load the content (not built yet: M24)
  report               Show the last run's report

Options
  --assets <zip|dir>   The archive with the asset files
  --app <dir>          The app the import is for (default .). The report goes in <app>/.import, which is never committed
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
      if (!existsSync(join(out, REPORT_FILE))) {
        console.error(`No report in ${out}. Run "cms import builder analyze <export>" first.`);
        return 1;
      }
      console.log(summarize(await readReport(out)));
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
      const { analysis, index } = await analyze(source, { ...(assets ? { assets } : {}), onModel: (model, entries) => console.log(`  ${model}: ${entries}`) });
      await mkdir(out, { recursive: true });
      await Bun.write(join(out, "index.ndjson.gz"), Bun.gzipSync(new TextEncoder().encode(index.map((entry) => JSON.stringify(entry)).join("\n"))));
      const report = reportFromAnalysis(analysis, performance.now() - started);
      await writeReport(out, report);
      console.log(summarize(report));
      console.log(`Wrote ${join(out, REPORT_FILE)}.`);
      return 0;
    }
    if (command === "generate") {
      const app = resolve(flag("app") ?? ".");
      const configFile = join(app, "import.config.ts");
      const config = existsSync(configFile) ? ((await import(configFile)) as { default: ImportConfig }).default : {};
      const started = performance.now();
      const { analysis, index } = await analyze(source);
      const analyzed = performance.now();
      const { files, report: generated } = await generate(source, config, { analysis, index });
      for (const [path, text] of Object.entries(files)) {
        await mkdir(dirname(join(app, path)), { recursive: true });
        await Bun.write(join(app, path), text);
        console.log(`Wrote ${join(app, path)}.`);
      }
      const report = { ...reportFromAnalysis(analysis, analyzed - started), generate: generated };
      report.phases.generate = { ms: Math.round(performance.now() - analyzed) };
      addGenerateIssues(report);
      await writeReport(out, report);
      console.log(summarize(report));
      return 0;
    }
    if (command === "load") {
      console.error(`"load" isn't built yet (M24). "analyze", "generate" and "report" are.`);
      return 2;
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
