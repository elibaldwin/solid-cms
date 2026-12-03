import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Analysis, Tally } from "./analyze";
import type { GenerateReport } from "./generate";

/** The kinds of things an import can't carry over exactly. Every one is counted, with sample entry ids (IMP-3). */
export type IssueKind = "lossy" | "dangling" | "asset" | "path" | "unmapped" | "legacy" | "conflict" | "config" | "folded" | "filled";

export interface Issue extends Tally {
  kind: IssueKind;
  /** What happened, in words. */
  about: string;
  /** On how many entries, where that is counted (PROSE-4). */
  pages?: number;
}

export interface ImportReport {
  version: 1;
  createdAt: string;
  source: Analysis["export"];
  /** How long each phase took. */
  phases: Record<string, { ms: number }>;
  /** Per model: entries read, loaded and skipped. Loading comes with `load` (M24). */
  models: Record<string, { kind: string; read: number; loaded: number; skipped: number }>;
  issues: Record<string, Issue>;
  inventory: Analysis;
  /** What `generate` made, and what it couldn't carry over. */
  generate?: GenerateReport;
  /** What `load` wrote, the assets it added, and how the sampled entries compared with their source (IMP-4). */
  load?: import("./load").LoadReport;
  /** The audit's count, when it ran after the phase (AUDIT-2). */
  audit?: { differences: number; accepted: number; notAccepted: number; file: string };
}

/** The report that `analyze` leaves: the inventory, and what pass 1 can already tell won't come over exactly. */
export function reportFromAnalysis(analysis: Analysis, ms: number): ImportReport {
  const issues: Record<string, Issue> = {};
  const add = (key: string, kind: IssueKind, about: string, tally: Tally) => {
    if (tally.count > 0) issues[key] = { kind, about, ...tally };
  };
  add("reference.dangling", "dangling", `references to ${analysis.references.dangling.targets} entries the export doesn't have`, analysis.references.dangling);
  add("asset.not-in-manifest", "asset", "Builder asset URLs with no download record", analysis.assets.notInManifest);
  add("asset.failed", "asset", "asset downloads that failed (404 or an error)", { count: analysis.assets.failed.errors + analysis.assets.failed.notFound, samples: [] });
  add("symbol.missing", "lossy", "symbol uses whose symbol isn't in the export", analysis.symbols.missing);
  add("path.duplicate", "path", "paths more than one page has, of any page model, once a trailing slash is dropped", { count: Object.keys(analysis.duplicatePaths).length, samples: Object.values(analysis.duplicatePaths).flat().slice(0, 10) });
  for (const [name, uses] of Object.entries(analysis.components.unregistered)) add(`component.unregistered.${name}`, "unmapped", `uses of "${name}", which the registry doesn't describe`, { count: uses, samples: [] });
  return {
    version: 1,
    createdAt: new Date().toISOString(),
    source: analysis.export,
    phases: { analyze: { ms: Math.round(ms) } },
    models: Object.fromEntries(Object.entries(analysis.models).map(([name, model]) => [name, { kind: model.kind, read: model.entries, loaded: 0, skipped: 0 }])),
    issues,
    inventory: analysis,
  };
}

/** The schema's losses, as issues beside pass 1's. */
export function addGenerateIssues(report: ImportReport): void {
  const generated = report.generate;
  if (!generated) return;
  const add = (key: string, kind: IssueKind, about: string, samples: string[]) => {
    if (samples.length > 0) report.issues[key] = { kind, about, count: samples.length, samples: samples.slice(0, 10) };
  };
  add("schema.showIf-dropped", "lossy", "fields whose showIf is code the generator can't read, shown always (overrides can supply one)", generated.showIf.dropped.map((each) => `${each.at} (${each.reason})`));
  add("schema.default-dropped", "lossy", "defaults that don't fit the field they ended up on", generated.defaultsDropped);
  add("schema.reference-untargeted", "unmapped", "reference fields with no target model, kept as JSON", generated.references.untargeted);
  add("schema.undeclared-dropped", "legacy", "undeclared keys import.config.ts doesn't keep, dropped", Object.entries(generated.undeclared.dropped).flatMap(([owner, keys]) => keys.map((name) => `${owner}.${name}`)));
  add("schema.merged", "lossy", "fields declared more than once in one place, made one with every one's choices and no condition", generated.merged);
  add("schema.renamed", "lossy", "names that clashed with the CMS's own and were renamed (the mapping records each)", generated.renamed);
  add("schema.nested-blocks", "lossy", "blocks inside a list's items or an object, which have no place here and are left out", generated.nestedBlocks ?? []);
  add("config.needs-unmatched", "config", "data needs in import.config.ts that match no reference: a typo, or a field that is gone (SAFE-11)", generated.needsUnmatched ?? []);
  add("schema.required-dropped", "lossy", "component inputs and nested fields Builder marks required that some uses leave empty: not required here (OWN-3)", generated.required?.dropped ?? []);
}

const n = (value: number) => value.toLocaleString("en-US");

/** The report, readable. */
export function summarize(report: ImportReport): string {
  const a = report.inventory;
  const lines = [
    "# Builder import report",
    "",
    `Export ${a.export.generatedAt ?? "(undated)"}, read ${report.createdAt}.`,
    "",
    "## Inventory",
    "",
    `- ${n(a.totals.entries)} entries in ${a.totals.models} models (${a.totals.emptyModels} empty): ${Object.entries(a.totals.byKind).map(([kind, count]) => `${n(count)} ${kind}`).join(", ")}.`,
    ...(a.fieldGroupCandidates ?? []).map((candidate) => `- "${candidate.model}" has no entries and its fields are an object on ${candidate.foundOn.join(", ")}: a field group, if import.config.ts names it in fieldGroups (SEO-1).`),
    `- ${n(a.blocks.total)} blocks in ${n(a.blocks.layouts)} layouts: median ${a.blocks.perPage.median}, p99 ${a.blocks.perPage.p99}, at most ${a.blocks.perPage.max} per layout and ${a.blocks.maxDepth} deep; ${n(a.blocks.trackingPixels)} tracking pixels.`,
    `- ${a.components.registered} registered components, ${a.components.registeredUsed} of them used; ${Object.keys(a.components.unregistered).length} used but not registered.`,
    `- ${n(a.references.stored)} stored references (${n(a.references.includingSnapshots)} counting Builder's snapshots), to ${a.references.dangling.targets} missing entries from ${n(a.references.dangling.count)} places; ${a.references.cycles.groups} reference cycles; chains up to ${a.references.longestChain} steps.`,
    `- ${a.symbols.entries} symbols, ${a.symbols.used} used ${a.symbols.uses} times; ${a.symbols.inlineCopies} uses carry an inline copy; ${a.symbols.missing.count} point at a missing symbol.`,
    `- ${n(a.assets.referencedUrls)} Builder asset URLs (${n(a.assets.referencedAssets)} assets); ${n(a.assets.downloaded)} files downloaded, ${n(a.assets.failed.errors)} errors and ${n(a.assets.failed.notFound)} not found; ${a.assets.notInManifest.count} URLs with no download record.`,
    ...(a.assets.files !== undefined ? [`- ${n(a.assets.files)} files in the asset archive.`] : []),
    `- ${n(a.assets.remoteImages)} images on other hosts (${n(a.assets.remoteImagesIncludingSnapshots)} counting snapshots), on ${Object.keys(a.assets.remoteHosts ?? {}).length} hosts, which the generated config allows (MEDIA-3).`,
    `- ${n(a.richText.inlineColors.uses)} inline text colors in HTML (${n(a.richText.inlineColors.usesIncludingSnapshots)} counting snapshots), ${a.richText.inlineColors.distinct} distinct.`,
    "",
    ...(report.generate
      ? [
          "## Generated",
          "",
          `- ${report.generate.pageTypes} page types and ${report.generate.types} types.`,
          `- ${report.generate.components.registered} registered components, ${report.generate.components.unregistered} used but not registered, and ${report.generate.components.builtInPlaceholders} built-ins as placeholders; built-ins as blocks: ${report.generate.components.builtInBlocks.join(", ")}.`,
          `- showIf: ${report.generate.showIf.translated} translated, ${report.generate.showIf.dropped.length} left out.`,
          `- Undeclared keys: ${Object.values(report.generate.undeclared?.kept ?? {}).flat().length} kept as import.config.ts names them, ${Object.values(report.generate.undeclared?.dropped ?? {}).flat().length} dropped.`,
          ...Object.entries(report.generate.rules)
            .sort(([a], [b]) => (a < b ? -1 : 1))
            .map(([rule, count]) => `  - ${rule}: ${count}`),
          "",
        ]
      : []),
    ...(report.load?.links
      ? [
          "## Links to the site itself",
          "",
          `- ${n(report.load.links.toEntry)} links became links to their pages' entries, and ${n(report.load.links.toPath)} became the site's paths.`,
          `- ${report.load.links.nowhere.length} paths, behind ${n(report.load.links.nowhere.reduce((sum, each) => sum + each.links, 0))} links, lead to neither a page nor a redirect here (REDIR-6 looks them up):`,
          ...report.load.links.nowhere.map((each) => `  - ${each.path}: ${each.links}`),
          ...(report.load.links.preview.length > 0
            ? [`- Links to Builder's preview hosts, an editing mistake on the live site, rewritten as the site's:`, ...report.load.links.preview.map((each) => `  - ${each.path}: ${each.links}`)]
            : []),
          "",
        ]
      : []),
    ...(report.load?.drafts
      ? [
          "## Drafts",
          "",
          ...Object.entries(report.load.drafts).map(([model, each]) => `- ${model}: ${n(each.read)} read; ${n(each.drafts)} loaded as drafts, ${n(each.changes)} as their published entry's changes, ${n(each.published)} published, ${n(each.leftOut)} left out.`),
          "",
        ]
      : []),
    ...(report.audit
      ? ["## Checked against Builder", "", `- ${report.audit.differences} differences: ${report.audit.notAccepted} not accepted, ${report.audit.accepted} accepted in import.config.ts. The list: ${report.audit.file}.`, ""]
      : []),
    "## Issues",
    "",
    ...Object.entries(report.issues).map(([key, issue]) => `- **${key}** (${issue.kind}): ${n(issue.count)} ${issue.about}${issue.pages !== undefined ? `, on ${n(issue.pages)} entries` : ""}${issue.samples.length > 0 ? `. For example: ${issue.samples.slice(0, 3).join(", ")}` : ""}`),
    "",
    "## Phases",
    "",
    ...Object.entries(report.phases).map(([phase, time]) => `- ${phase}: ${(time.ms / 1000).toFixed(1)} s`),
    "",
  ];
  return lines.join("\n");
}

/** Each phase writes a report of its own, so a later analyze leaves the load's in place (ONE-4). */
export type Phase = "analyze" | "generate" | "load";
export const PHASES: readonly Phase[] = ["analyze", "generate", "load"];
export const reportFile = (phase: Phase) => `${phase}-report.json`;

export async function writeReport(dir: string, phase: Phase, report: ImportReport): Promise<void> {
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, reportFile(phase)), `${JSON.stringify(report, null, 2)}\n`);
  await writeFile(join(dir, `${phase}-report.md`), summarize(report));
}

export async function readReport(dir: string, phase: Phase): Promise<ImportReport> {
  return JSON.parse(await readFile(join(dir, reportFile(phase)), "utf8")) as ImportReport;
}
