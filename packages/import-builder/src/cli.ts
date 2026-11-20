import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { analyze } from "./analyze";
import { readReport, summarize, writeReport, REPORT_FILE, reportFromAnalysis } from "./report";
import { MissingExportError, openExport } from "./source";

export const usage = `Usage: cms import builder <command> [export] [options]

Commands
  analyze <export>     Read the export (a zip or its extracted folder) and write the inventory and gap report
  generate <export>    Write the schema and components (not built yet: M23)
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
    if (command === "generate" || command === "load") {
      console.error(`"${command}" isn't built yet (${command === "generate" ? "M23" : "M24"}). "analyze" and "report" are.`);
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
