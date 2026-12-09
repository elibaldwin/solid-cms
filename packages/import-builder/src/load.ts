import { ASSET_TYPE, FRAGMENT_TYPE, fieldsOf, isRef, itemOf, regionBlock, type AnyField, type CmsConfig } from "@cms/core";
import { columnName, quote, tableName } from "@cms/core/server";
import { UPLOAD_TYPES, type AssetLibrary } from "@cms/core/assets";
import type { Cms } from "@cms/core/server";
import { draftsFile, parseEntry, type Analysis, type IndexEntry, type Rewrite } from "./analyze";
import { ASSET_URL, type BuilderEntry, type BuilderModel } from "./builder";
import type { GeneratedMapping } from "./generate";
import type { Issue } from "./report";
import type { ExportSource } from "./source";
import { blocksOf, type BlockContext, type SymbolParams } from "./blocks";
import { colorKey } from "./palette";
import { htmlToDoc } from "./richtext";
import { compareWithSource } from "./roundtrip";
import { makeConverter, newScope, transformEntry, type InlineAsset, type Notes, type Scope, type TransformContext, type Transformed } from "./transform";
import { siteLinks, type LinkReport, type SiteOptions } from "./links";
import { planMerges } from "./merge";

/**
 * What a load leaves for the next: the references still waiting for their targets, and what was loaded when. What
 * an import brought in, and so may remove, is the database's provenance records, not this (SAFE-3).
 */
export interface LoadState {
  version: 1;
  /** By entry: its model, and the entries it points at that weren't loaded yet. */
  waiting: Record<string, { model: string; targets: string[] }>;
  /** By model: when it was last loaded. */
  loaded: Record<string, { at: string; entries: number }>;
}

/** The source name an import from Builder records as its entries' provenance. */
export const SOURCE = "builder";
export const emptyState = (): LoadState => ({ version: 1, waiting: {}, loaded: {} });

/** A value with its objects' keys in order, so two of the same props compare equal however they were written. */
const sorted = (value: unknown): unknown =>
  Array.isArray(value) ? value.map(sorted) : value && typeof value === "object" ? Object.fromEntries(Object.entries(value as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : 1)).map(([key, each]) => [key, sorted(each)])) : value;

export interface LoadOptions {
  cms: Cms;
  mapping: GeneratedMapping;
  analysis: Analysis;
  index: readonly IndexEntry[];
  state: LoadState;
  /** LOAD-4: these models only, in dependency order. All of them otherwise. */
  models?: readonly string[];
  dangling?: "null" | "stub";
  /** SAFE-1: rewrite (or remove) entries edited in the CMS since their import, instead of keeping them and saying so. */
  overwriteEdits?: boolean;
  /** PURGE-2: one full purge at the CDN in place of the tags of what it changed. */
  purgeEverything?: boolean;
  /** LOAD-3: the asset files, and the library to put them in. */
  /** The archive with Builder's files, and `more`: folders laid out as it is, of files fetched since (FILES-3). */
  assets?: { source: ExportSource; library: AssetLibrary; more?: readonly ExportSource[] };
  /** Inline images found in the content go in the library too, when there is one. */
  library?: AssetLibrary;
  batchSize?: number;
  /** IMP-4 and TEST-5: how many entries per model to compare with their source. */
  sample?: number;
  log?: (line: string) => void;
  /** LINK-1 to LINK-4: the site's own hosts, whose links become its paths, and the redirects the import registers. */
  site?: SiteOptions;
  /** Page fields filled from a block of the page (ImportConfig's fromBlocks). */
  fromBlocks?: TransformContext["fromBlocks"];
  /** SEO-1, SEO-3, SEO-4: field-group models, and fields filled from others (ImportConfig's fieldGroups and fold). */
  fieldGroups?: TransformContext["fieldGroups"];
  fold?: TransformContext["fold"];
  renamedValues?: TransformContext["renamedValues"];
  /** DUR-1: what blocks leave empty, filled by the app (ImportConfig's fill). */
  fill?: TransformContext["fill"];
  /** Components replaced by the blocks they hold (ImportConfig's unwrap). */
  unwrap?: import("./config").ImportConfig["unwrap"];
  /** UMODEL-2, UMODEL-3: models left out by name, with why (ImportConfig's leaveOut). */
  leaveOut?: import("./config").ImportConfig["leaveOut"];
  /** UMODEL-6: models whose entries are discarded, with why (ImportConfig's discard). */
  discard?: import("./config").ImportConfig["discard"];
  /** UMODEL-4: layout regions filled from a model's entry (ImportConfig's regions). */
  regions?: import("./config").ImportConfig["regions"];
  /** IMP-7, IMP-8: entries merged into one, and entries nothing refers to left out (ImportConfig's merge and dropUnreferenced). */
  merge?: import("./config").ImportConfig["merge"];
  dropUnreferenced?: import("./config").ImportConfig["dropUnreferenced"];
}

export interface LoadReport {
  models: Record<string, { read: number; loaded: number; unchanged: number; skipped: number; removed: number; conflicts: number; ms?: number }>;
  /** SCALE-1: how long each part took, in ms, and the most memory the process held, in bytes. */
  timings?: { assets: number; stream: number; finish: number; waiting: number; removals: number; roundTrip: number; total: number };
  peakRss?: number;
  assets: { uploaded: number; existing: number; refused: number; inline: number };
  /** TEST-5: the sampled entries, and their source's leaves: carried, covered by a note, or neither. */
  roundTrip: { entries: number; leaves: number; carried: number; covered: number; differences: number };
  issues: Record<string, Issue>;
  /** LINK-4: what was rewritten to the site's own paths and entries, and the paths that lead nowhere here. */
  links?: LinkReport;
  /** DRAFT-1 to DRAFT-3: the export's drafts by model, and of them those loaded as drafts, as a published entry's changes, published, or left out. */
  drafts?: Record<string, { read: number; drafts: number; changes: number; published: number; leftOut: number }>;
}

/** What a stub holds for a required field: a stand-in of the field's kind, or nothing where none can stand in (a reference, a file). */
function stubValue(field: AnyField): unknown {
  const choices = (field as AnyField & { choices?: readonly string[] }).choices ?? [];
  switch (field.kind) {
    case "text":
      return "(missing from the export)";
    case "number":
      return 0;
    case "boolean":
      return false;
    case "date":
      return "1970-01-01";
    case "datetime":
      return "1970-01-01T00:00:00.000Z";
    case "select":
      return choices[0];
    case "multiSelect":
      return choices.slice(0, 1);
    case "json":
      return {};
    case "richText":
      return { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "(missing from the export)" }] }] };
    case "array":
      return [];
    case "object":
      return stubData((field as AnyField & { fields: Record<string, AnyField> }).fields);
    default:
      return undefined;
  }
}

/** A stub's values: every required field's stand-in. */
function stubData(fields: Readonly<Record<string, AnyField>>): Record<string, unknown> {
  const data: Record<string, unknown> = {};
  for (const [name, field] of Object.entries(fields)) {
    if (!field.options.required || field.options.default !== undefined) continue;
    const value = stubValue(field);
    if (value !== undefined) data[name] = value;
  }
  return data;
}

/**
 * Counts what the transform and the load can't carry over, with up to ten samples each; and for the entries in
 * `noted`, every path a note was recorded for, which the round trip needs whole (TEST-5).
 */
function notesInto(issues: Record<string, Issue>, noted: ReadonlyMap<string, Set<string>> = new Map()): Notes {
  return {
    add(key, kind, about, sample, at) {
      const issue = (issues[key] ??= { kind, about, count: 0, samples: [] });
      issue.count++;
      if (issue.samples.length < 10 && !issue.samples.includes(sample)) issue.samples.push(sample);
      if (at) noted.get(at.entry)?.add(at.path);
    },
  };
}

/** The types a field points at, however deep. */
function targetsOf(field: AnyField, into: Set<string>): void {
  if (isRef(field)) for (const target of (field as unknown as { targets: readonly string[] }).targets) into.add(target);
  const item = itemOf(field);
  if (item) targetsOf(item, into);
  for (const inner of Object.values(fieldsOf(field) ?? {})) targetsOf(inner, into);
}

/** LOAD-4: models in the order they depend on each other, references first. A cycle is broken by name. */
export function loadOrder(config: CmsConfig, mapping: GeneratedMapping, models: readonly string[]): string[] {
  const byType = new Map(Object.entries(mapping.models).map(([model, type]) => [type, model]));
  const needs = new Map<string, string[]>();
  for (const model of models) {
    const def = config.types.get(mapping.models[model] ?? "");
    const targets = new Set<string>();
    for (const field of Object.values(def?.fields ?? {})) targetsOf(field, targets);
    needs.set(model, [...targets].map((type) => byType.get(type)).filter((each): each is string => each !== undefined && each !== model && models.includes(each)).sort());
  }
  const order: string[] = [];
  const state = new Map<string, "visiting" | "done">();
  const visit = (model: string) => {
    if (state.has(model)) return;
    state.set(model, "visiting");
    for (const need of needs.get(model) ?? []) visit(need);
    state.set(model, "done");
    order.push(model);
  };
  for (const model of [...models].sort()) visit(model);
  return order;
}

/**
 * MAP-6 and SAFE-10: each page's path as it will be. A path more than one page has, once normalized and across every
 * page model, stays with the first by id; a path a page made in the CMS already has goes to that page. The others get
 * the first numbered suffix that no page has, in the export or in the CMS.
 */
async function renumberPaths(cms: Cms, analysis: Analysis, index: readonly IndexEntry[]): Promise<Map<string, string>> {
  const ids = new Set(index.map((entry) => entry.id));
  const held = new Set<string>();
  for (const type of cms.config.pages.keys()) {
    const { rows } = await cms.db.query<{ path: string; entry_id: string }>(`select distinct path, entry_id from "${tableName(type).replace(/"/g, '""')}"`);
    for (const row of rows) if (!ids.has(row.entry_id)) held.add(row.path);
  }
  const used = new Set([...index.flatMap((entry) => (entry.path === undefined ? [] : [entry.path])), ...held]);
  const clashes = new Map(Object.entries(analysis.duplicatePaths).map(([path, pages]) => [path, pages.slice(1)]));
  for (const entry of index) if (entry.path !== undefined && held.has(entry.path) && !clashes.get(entry.path)?.includes(entry.id)) clashes.set(entry.path, [...(clashes.get(entry.path) ?? []), entry.id]);
  const paths = new Map<string, string>();
  for (const [path, pages] of [...clashes].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const base = path === "/" ? "/home" : path;
    for (const id of pages.toSorted()) {
      let n = 2;
      while (used.has(`${base}-${n}`)) n++;
      used.add(`${base}-${n}`);
      paths.set(id, `${base}-${n}`);
    }
  }
  return paths;
}

/** A model's entries, as the export holds them: its published ones, or its drafts. */
async function* entriesOf(source: ExportSource, model: string, drafts = false): AsyncGenerator<BuilderEntry & { _draftReplacesPublishedId?: unknown }> {
  const path = drafts ? draftsFile(model) : `content/${model}.ndjson.gz`;
  if (!(await source.has(path))) return;
  for await (const line of source.lines(path)) yield drafts ? parseEntry(line) : (JSON.parse(line) as BuilderEntry);
}

/** A model's published entries, then its drafts. */
async function* everyEntryOf(source: ExportSource, model: string): AsyncGenerator<BuilderEntry> {
  yield* entriesOf(source, model);
  yield* entriesOf(source, model, true);
}

/**
 * UMODEL-5: the pictures Builder's editor made of entries (an entry's `screenshot`, the editor's own and not content),
 * and the asset ids the content names anywhere else.
 */
async function editorThumbnails(source: ExportSource, models: readonly BuilderModel[]): Promise<{ shots: Set<string>; named: Set<string> }> {
  const shots = new Set<string>();
  const named = new Set<string>();
  // A reference keeps a snapshot of the entry it points at, its `screenshot` with it: a thumbnail at any depth is one.
  const shotOf = (value: unknown) => (typeof value === "string" ? new RegExp(ASSET_URL.source).exec(value)?.[1] : undefined);
  for (const model of models) {
    for await (const entry of everyEntryOf(source, model.name)) {
      const content = JSON.stringify(entry, (key, value: unknown) => {
        if (key !== "screenshot") return value;
        const shot = shotOf(value);
        if (shot) shots.add(shot);
        return undefined;
      });
      for (const match of content.matchAll(new RegExp(ASSET_URL.source, "g"))) named.add(match[1]!);
    }
  }
  return { shots, named };
}

const sha256 = (data: Uint8Array) => new Bun.CryptoHasher("sha256").update(data).digest("hex");

/** LOAD-3: Builder's downloaded files into the library, by their asset id, with their names and folders. Returns what is in it. */
async function loadAssets(options: LoadOptions, source: ExportSource, report: LoadReport, notes: Notes, thumbnails: { shots: Set<string>; named: Set<string> } = { shots: new Set(), named: new Set() }): Promise<Set<string>> {
  const { rows } = await options.cms.db.query<{ id: string }>("select id from cms_entries where type = 'asset'");
  const library = new Set(rows.map((row) => row.id));
  if (!options.assets) return library;
  const { source: files, library: target } = options.assets;
  const json = async <T>(path: string, fallback: T): Promise<T> => ((await files.has(path)) ? ((JSON.parse(await files.text(path)) as T) ?? fallback) : (await source.has(path)) ? (JSON.parse(await source.text(path)) as T) : fallback);
  type Download = { file: string | null; status: number | string; contentType?: string };
  const manifest = await json<Record<string, Download>>("assets/download-manifest.json", {});
  const described = await json<Record<string, { name?: string; folder?: string }>>("assets/library-assets.json", {});
  const folders = await json<{ id: string; name: string; parentFolder: string | null }[]>("assets/library-folders.json", []);
  const folderById = new Map(folders.map((folder) => [folder.id, folder]));
  const folderPath = (id: string | undefined): string | undefined => {
    const names: string[] = [];
    for (let at = id ? folderById.get(id) : undefined; at && names.length < 10; at = at.parentFolder ? folderById.get(at.parentFolder) : undefined) names.unshift(at.name);
    return names.length > 0 ? names.join("/") : undefined;
  };
  // Each file from the first source that has it: the archive, then the folders of files fetched since.
  const downloads = new Map<string, { name: string; from: ExportSource; type?: string }>();
  const add = (from: ExportSource, records: Record<string, Download>) => {
    for (const [url, record] of Object.entries(records)) {
      const asset = new RegExp(ASSET_URL.source).exec(url)?.[1];
      if (asset && record.status === 200 && record.file && !downloads.has(asset)) downloads.set(asset, { name: record.file, from, ...(record.contentType ? { type: record.contentType } : {}) });
    }
  };
  add(files, manifest);
  for (const more of options.assets.more ?? []) if (await more.has("assets/download-manifest.json")) add(more, JSON.parse(await more.text("assets/download-manifest.json")) as Record<string, Download>);
  // UMODEL-5: an entry's editor thumbnail isn't an asset, nor a file with the same bytes that content doesn't name. One
  // the content does name is kept, whatever it shows. Those already in the library go, unless something uses them.
  const bytesOf = async (asset: string) => {
    const at = downloads.get(asset);
    const path = at ? `assets/files/${at.name}` : undefined;
    return at && path && (await at.from.has(path)) ? at.from.bytes(path) : undefined;
  };
  const thumbnail = new Set([...thumbnails.shots].filter((asset) => !thumbnails.named.has(asset)));
  const thumbnailBytes = new Set<string>();
  for (const asset of thumbnail) {
    const data = await bytesOf(asset);
    if (data) thumbnailBytes.add(sha256(data));
  }
  const gone: string[] = [];
  // A file fetched from an address with no extension is saved as ".bin": named by the type it was served as.
  const named = (name: string, type: string | undefined) => {
    const extension = Object.entries(UPLOAD_TYPES).find(([, mime]) => mime === type?.split(";")[0]?.trim())?.[0];
    return extension && name.endsWith(".bin") ? `${name.slice(0, -4)}.${extension}` : name;
  };
  for (const [asset, { name, from, type }] of [...downloads].sort(([a], [b]) => (a < b ? -1 : 1))) {
    if (thumbnail.has(asset)) {
      notes.add("asset.thumbnail", "asset", "entries' editor thumbnails (their screenshot), not made assets", asset);
      if (library.has(asset)) gone.push(asset);
      continue;
    }
    if (!thumbnails.named.has(asset) && thumbnailBytes.size > 0) {
      const data = await bytesOf(asset);
      if (data && thumbnailBytes.has(sha256(data))) {
        notes.add("asset.thumbnail-copy", "asset", "files with an editor thumbnail's bytes that no content names, not made assets", asset);
        if (library.has(asset)) gone.push(asset);
        continue;
      }
    }
    if (library.has(asset)) {
      report.assets.existing++;
      continue;
    }
    const path = `assets/files/${name}`;
    if (!(await from.has(path))) continue;
    try {
      const folder = folderPath(described[asset]?.folder);
      await target.upload({ name: described[asset]?.name || named(name, type), data: await from.bytes(path) }, { id: asset, ...(folder ? { folder } : {}) });
      library.add(asset);
      report.assets.uploaded++;
    } catch (error) {
      report.assets.refused++;
      notes.add("asset.refused", "asset", "downloaded files the library refused (kind or size), kept as their addresses", `${asset}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  for (const asset of gone) {
    try {
      await target.remove(asset);
      library.delete(asset);
      notes.add("asset.thumbnail-removed", "asset", "editor thumbnails an earlier import made assets, removed", asset);
    } catch (error) {
      notes.add("asset.thumbnail-kept", "asset", "editor thumbnails an earlier import made assets, kept because something uses them", `${asset}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  return library;
}

/**
 * Loads an export into an app (LOAD-1 to LOAD-4): assets, then the chosen models' entries as one stream in dependency
 * order, then the references that waited for entries loaded since. Running it again changes only what changed.
 */
export async function load(source: ExportSource, options: LoadOptions): Promise<LoadReport> {
  const { cms, mapping } = options;
  const config = cms.config;
  const log = options.log ?? (() => {});
  const report: LoadReport = { models: {}, assets: { uploaded: 0, existing: 0, refused: 0, inline: 0 }, roundTrip: { entries: 0, leaves: 0, carried: 0, covered: 0, differences: 0 }, issues: {} };
  const began = performance.now();
  let peak = process.memoryUsage().rss;
  const sampler = setInterval(() => void (peak = Math.max(peak, process.memoryUsage().rss)), 250);
  const modelMs: Record<string, number> = {};
  const marks = { assets: 0, stream: 0, finish: 0, waiting: 0, removals: 0, roundTrip: 0 };
  try {
  const noted = new Map<string, Set<string>>();
  const notes = notesInto(report.issues, noted);
  const models = JSON.parse(await source.text("schema/models.json")) as BuilderModel[];
  const byName = new Map(models.map((model) => [model.name, model]));
  const unknown = (options.models ?? []).filter((name) => !byName.has(name));
  if (unknown.length > 0) throw new Error(`The export has no model named ${unknown.join(", ")}.`);
  // OWN-6: a schema kept by hand may have let a type go, and a later export may have models the mapping doesn't know.
  // Their entries are left out, and said.
  const countOf = (name: string) => options.analysis.models[name]?.entries ?? 0;
  const leftOut = (key: string, about: string, names: readonly string[], sample: (name: string) => string) => {
    if (names.length > 0) report.issues[key] = { kind: "unmapped", about, count: names.reduce((sum, name) => sum + countOf(name), 0), samples: names.slice(0, 10).map(sample) };
  };
  // UMODEL-2, UMODEL-3: a model left out by name holds no entry, or the load stops before it writes anything.
  const leaveOut = options.leaveOut ?? {};
  const held = Object.keys(leaveOut).filter((name) => countOf(name) > 0);
  if (held.length > 0) throw new Error(`The export holds entries of ${held.map((name) => `"${name}" (${countOf(name)})`).join(", ")}, which import.config.ts leaves out (${held.map((name) => leaveOut[name]).join("; ")}). Give the model a type, or take it out of leaveOut, then load again.`);
  if (Object.keys(leaveOut).length > 0) report.issues["schema.left-out"] = { kind: "unmapped", about: "models left out by import.config.ts, with why", count: 0, samples: Object.entries(leaveOut).map(([name, why]) => `${name}: ${why}`) };
  // UMODEL-6: a model discarded by name: its entries aren't loaded, and references to them are dropped.
  const discard = options.discard ?? {};
  const discardedModels = new Set(Object.keys(discard));
  if (discardedModels.size > 0) report.issues["schema.discarded"] = { kind: "unmapped", about: "entries of models import.config.ts discards, with why, not loaded", count: [...discardedModels].reduce((sum, name) => sum + countOf(name), 0), samples: Object.entries(discard).map(([name, why]) => `${name} (${countOf(name)} entries): ${why}`) };
  const regionModels = new Set(Object.values(options.regions ?? {}).map((each) => each.model));
  const asked = (name: string) => !(name in leaveOut) && !discardedModels.has(name) && !regionModels.has(name) && !options.fieldGroups?.includes(name);
  const mapped = models.map((model) => model.name).filter((name) => mapping.models[name] && mapping.models[name] !== "fragment" && asked(name));
  const gone = mapped.filter((name) => !config.types.has(mapping.models[name]!));
  leftOut("schema.type-gone", "entries of models whose type the config no longer has, left out", gone, (name) => `${name} (type "${mapping.models[name]}"): ${countOf(name)} entries`);
  leftOut("schema.model-unmapped", "entries of models the mapping doesn't know, left out", models.map((model) => model.name).filter((name) => !mapping.models[name] && asked(name)), (name) => `${name}: ${countOf(name)} entries`);
  const all = mapped.filter((name) => !gone.includes(name));
  // Symbols are fragments, which pages place: they come first in every load (and are left alone when unchanged).
  const symbolModel = models.find((model) => mapping.models[model.name] === "fragment")?.name;
  const chosen = [...(symbolModel ? [symbolModel] : []), ...loadOrder(config, mapping, options.models ? all.filter((name) => options.models!.includes(name)) : all)];

  const assetsStarted = performance.now();
  const assets = await loadAssets(options, source, report, notes, options.assets ? await editorThumbnails(source, models) : undefined);
  const { rows: assetRows } = await cms.db.query<{ id: string; url: string }>(`select entry_id as id, url from "${tableName(ASSET_TYPE).replace(/"/g, '""')}" where stage = 'published' and url is not null`);
  const assetUrls = new Map(assetRows.map((row) => [row.id, row.url]));
  marks.assets = performance.now() - assetsStarted;
  if (options.assets) log(`Assets: ${report.assets.uploaded} added, ${report.assets.existing} already there, ${report.assets.refused} refused.`);
  const library = options.assets?.library ?? options.library;

  // Palette tokens by their colors, for color fields.
  const palette = new Map<string, string>();
  // By color, whatever syntax it is written in. Where two tokens share a color, the first one declared is used.
  for (const [name, value] of Object.entries(config.tokens)) if (name.startsWith("palette.") && typeof value === "string" && !palette.has(colorKey(value))) palette.set(colorKey(value), name);
  // A retired palette's colors are their successors' tokens (OWN-4).
  for (const [value, name] of Object.entries(config.richText.colorAliases ?? {})) if (name in config.tokens) palette.set(colorKey(value), name);

  // DRAFT-1, DRAFT-2: the drafts, and the rewrites of published entries. Of two rewrites of one entry, the one saved
  // later is taken; saved at the same moment, the later in the export. One saved before its entry last changed is left
  // out and named, as are the drafts of discarded models.
  const drafted = new Set(options.index.filter((entry) => entry.draft).map((entry) => entry.id));
  const lastUpdated = new Map(options.index.map((entry) => [entry.id, entry.lastUpdated ?? 0]));
  const rewrites = (options.analysis.drafts?.rewrites ?? []).filter((rewrite) => !rewrite.alone);
  const rewriteTarget = new Map(rewrites.map((rewrite) => [rewrite.id, rewrite.target]));
  const rewriteOf = new Map<string, Rewrite>();
  for (const rewrite of rewrites) {
    if (discardedModels.has(rewrite.model)) continue;
    if ((rewrite.lastUpdated ?? 0) < (lastUpdated.get(rewrite.target) ?? 0)) {
      notes.add(`draft.rewrite-older.${rewrite.model}`, "lossy", "rewrites saved before their published entry last changed, not loaded as its changes: rewrite → entry", `${rewrite.id} → ${rewrite.target}`);
      continue;
    }
    const had = rewriteOf.get(rewrite.target);
    if (had) notes.add(`draft.rewrite-replaced.${rewrite.model}`, "lossy", "rewrites of an entry another rewrite saved later replaces, not loaded", had.id);
    if (!had || (rewrite.lastUpdated ?? 0) >= (had.lastUpdated ?? 0)) rewriteOf.set(rewrite.target, rewrite);
  }
  for (const rewrite of options.analysis.drafts?.rewrites ?? []) if (rewrite.alone && !discardedModels.has(rewrite.model)) notes.add(`draft.rewrite-alone.${rewrite.model}`, "lossy", "rewrites of an entry the export doesn't have, loaded as drafts", `${rewrite.id} → ${rewrite.target}`);
  const placedSymbols = new Set(options.analysis.drafts?.placedSymbols ?? []);
  const redirects = options.site?.redirects;
  for (const entry of options.index) if (entry.draft && entry.path !== undefined && redirects?.has(entry.path)) notes.add(`draft.redirect.${entry.model}`, "conflict", "drafts at an address a redirect holds: the redirect works until the draft is published", `${entry.id} ${entry.path}`);
  for (const [name, count] of Object.entries(options.analysis.drafts?.entries ?? {})) {
    report.drafts ??= {};
    report.drafts[name] = { read: count, drafts: 0, changes: 0, published: 0, leftOut: 0 };
    if (discardedModels.has(name)) {
      report.drafts[name].leftOut = count;
      notes.add(`draft.discarded.${name}`, "unmapped", "drafts of models import.config.ts discards, not loaded", `${name}: ${count}`);
    }
  }

  // IMP-7, IMP-8: which entries stand in for others, and which nothing refers to, decided before anything is read.
  const merges = await planMerges(options.index, (model) => entriesOf(source, model), { merge: options.merge, dropUnreferenced: options.dropUnreferenced });
  const mergedAway = (id: string) => merges.into.has(id) || merges.dropped.has(id);
  for (const merge of merges.merges)
    notes.add(`merge.${merge.model}`, "lossy", `${merge.model} entries that stand for one, merged into the one most used: kept ← left out (published entries pointed at the kept one)`, `${merge.kept} ← ${merge.left.join(", ")} (${merge.moved})`);
  const droppedModel = new Map(options.index.filter((entry) => merges.dropped.has(entry.id)).map((entry) => [entry.id, entry.model]));
  for (const id of merges.dropped) notes.add(`dropped.${droppedModel.get(id)}`, "lossy", "entries nothing in the export refers to, left out (import.config.ts's dropUnreferenced)", id);
  const indexIds = new Set(options.index.map((entry) => entry.id));
  const inLoad = new Set(options.index.filter((entry) => chosen.includes(entry.model)).map((entry) => entry.id));
  const loadedIds = new Set((await cms.db.query<{ id: string }>("select id from cms_entries")).rows.map((row) => row.id));
  const finalPaths = await renumberPaths(cms, options.analysis, options.index);
  // A draft holds its address, but links don't lead to it: it isn't on the site.
  const byPath = new Map(options.index.filter((entry) => entry.path !== undefined && !entry.draft).map((entry) => [finalPaths.get(entry.id) ?? entry.path!, { id: entry.id, model: entry.model }]));
  const modelById = new Map(options.index.map((entry) => [entry.id, entry.model]));
  const site = options.site ? siteLinks(options.site, (path) => byPath.get(path)) : undefined;
  const context: TransformContext = {
    ...(site ? { site } : {}),
    ...(options.fromBlocks ? { fromBlocks: options.fromBlocks } : {}),
    ...(options.fieldGroups ? { fieldGroups: options.fieldGroups } : {}),
    ...(options.fold ? { fold: options.fold } : {}),
    ...(options.renamedValues ? { renamedValues: options.renamedValues } : {}),
    ...(options.fill ? { fill: options.fill } : {}),
    config,
    mapping,
    mergedInto: (id) => merges.into.get(id) ?? rewriteTarget.get(id),
    available: (id) => inLoad.has(id) || loadedIds.has(id),
    exists: (id) => indexIds.has(id),
    discarded: (id, model) => discardedModels.has(model ?? modelById.get(id) ?? ""),
    pages: { at: (path) => byPath.get(path), model: (id) => modelById.get(id) },
    assets,
    assetUrls,
    palette,
    dangling: options.dangling ?? "null",
    inlineAssets: (options.assets?.library ?? options.library) !== undefined,
    notes,
  };
  // MAP-4: rich text through the field's own options, so what it allows is what comes over.
  const themes = new Set(Object.keys(config.richText.highlightThemes ?? {}));
  // PROSE-4: the inline styles rich text drops, by property: how often, on how many entries, and the first places.
  const droppedPages = new Map<string, Set<string>>();
  const dropStyle = (scope: Scope, path: string | undefined, property: string, value: string) => {
    const key = `richtext.style.${property}`;
    const issue = (report.issues[key] ??= { kind: "unmapped", about: `rich text: inline ${property} not kept (PROSE-4)`, count: 0, samples: [], pages: 0 });
    issue.count++;
    const pages = droppedPages.get(key) ?? droppedPages.set(key, new Set()).get(key)!;
    pages.add(scope.entry);
    issue.pages = pages.size;
    const sample = `${scope.entry}${path === undefined ? "" : ` ${path}`}: ${value.slice(0, 40)}`;
    if (issue.samples.length < 10 && !issue.samples.some((each) => each.startsWith(scope.entry))) issue.samples.push(sample);
  };
  const richText = (scope: Scope, notesTo: Notes, path?: string) => (html: string, field: AnyField, large = false) => {
    const styles = (field as AnyField & { styles?: import("@cms/core").RichTextStyleOptions }).styles ?? {};
    // Quill's Huge is live's large text (rich-text.module.css: .ql-size-huge and .richTextLarge are both body-lg).
    const huge = styles.sizes ? `${styles.sizes}.huge` : undefined;
    return htmlToDoc(html, {
      styles,
      tokens: config.tokens as Record<string, string | number>,
      ...(site ? { link: site.path } : {}),
      rules: config.richText,
      themes,
      assets,
      leftover: (kind) => notesTo.add(`richtext.${kind}`, "lossy", `rich text: ${kind}, left out`, scope.entry, path === undefined ? undefined : { entry: scope.entry, path }),
      droppedStyle: (property, value) => dropStyle(scope, path, property, value),
      ...(field.options.required ? { keepBlank: true } : {}),
      ...(large && huge && huge in (config.tokens as object) ? { large: huge } : {}),
    });
  };
  // MAP-5: each symbol's parameters, read from the plain state bindings inside it, before anything places it.
  const symbols = new Map<string, SymbolParams>();
  const blockContext = (scope: Scope, notesTo: Notes, bindings?: BlockContext["bindings"]): BlockContext => ({
    config,
    mapping,
    convert: makeConverter(context, scope),
    notes: notesTo,
    palette,
    symbol: (id) => symbols.get(id),
    richText: (html, field, path, options) => richText(scope, notesTo, path)(html, field, options?.large),
    ...(bindings ? { bindings } : {}),
    at: scope.entry,
    entry: scope.entry,
    anchors: (scope.anchors ??= new Set()),
    ...(options.unwrap ? { unwrap: options.unwrap } : {}),
  });
  context.richText = (html, field, at) => richText(newScope(at.entry, at.model), notes, at.path)(html, field);
  context.blocks = (elements, scope) => blocksOf(elements, blockContext(scope, notes));
  const quiet: Notes = { add: () => {} };
  if (symbolModel) {
    for await (const entry of everyEntryOf(source, symbolModel)) {
      const params: NonNullable<BlockContext["bindings"]> = { params: [] };
      const blocks = entry.data?.blocks;
      if (Array.isArray(blocks)) blocksOf(blocks, blockContext(newScope(entry.id, symbolModel), quiet, params));
      const types = new Map<string, string>();
      const walk = (list: readonly import("@cms/core").Block[]) => {
        for (const block of list) {
          types.set(block.id, block.type);
          for (const children of Object.values(block.slots ?? {})) walk(children);
        }
      };
      if (Array.isArray(blocks)) walk(blocksOf(blocks, blockContext(newScope(entry.id, symbolModel), quiet)));
      const byState = new Map<string, { block: string; prop: string; type: string }[]>();
      for (const param of params.params) byState.set(param.label, [...(byState.get(param.label) ?? []), { block: param.block, prop: param.prop, type: types.get(param.block) ?? "" }]);
      symbols.set(entry.id, { byState });
    }
  }
  /** A symbol as a fragment: its name, its blocks, and a parameter for each plain state binding. */
  const fragmentOf = (entry: BuilderEntry): Transformed => {
    const scope = newScope(entry.id, symbolModel!);
    const params: NonNullable<BlockContext["bindings"]> = { params: [] };
    const blocks = Array.isArray(entry.data?.blocks) ? blocksOf(entry.data.blocks, blockContext(scope, notes, params)) : [];
    // A fragment has a name, blocks and parameters: the rest of a symbol's data goes, and is said.
    for (const [key, value] of Object.entries(entry.data ?? {})) if (key !== "blocks" && value !== undefined && value !== null && value !== "" && !(Array.isArray(value) && value.length === 0)) notes.add(`symbol.${key}`, "lossy", `symbols' ${key}, dropped`, entry.id, { entry: entry.id, path: key });
    return {
      entry: {
        id: entry.id,
        type: "fragment",
        data: { name: entry.name?.trim() || `Symbol ${entry.id.slice(0, 8)}`, blocks, params: params.params },
        published: entry.published === "published",
        ...(entry.createdDate !== undefined ? { createdAt: entry.createdDate } : {}),
        ...((entry.lastUpdated ?? entry.createdDate) !== undefined ? { updatedAt: (entry.lastUpdated ?? entry.createdDate)! } : {}),
        ...(entry.firstPublished !== undefined ? { publishedAt: entry.firstPublished } : {}),
      },
      waiting: [...scope.waiting].sort(),
      stubs: scope.stubs,
      inlineAssets: scope.inlineAssets,
    };
  };

  const renumbered = finalPaths;

  const inline = new Set<string>();
  const addInline = async (found: readonly InlineAsset[]) => {
    for (const asset of found) {
      if (assets.has(asset.id) || inline.has(asset.id)) continue;
      inline.add(asset.id);
      if (!library) continue;
      try {
        await library.upload({ name: asset.name.endsWith(".svg") ? asset.name : `${asset.name}.svg`, data: new TextEncoder().encode(asset.svg) }, { id: asset.id, folder: "Icons" });
        assets.add(asset.id);
        report.assets.inline++;
      } catch (error) {
        notes.add("asset.inline-refused", "asset", "inline SVG images the library refused", `${asset.id}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  };

  const sample = options.sample ?? 20;
  const samples = new Map<string, { model: string; entry: BuilderEntry; type: string }>();
  const stubs = new Map<string, string>();
  const waiting = options.state.waiting;
  const seen = new Map<string, number>();
  const transformOne = async (model: BuilderModel, entry: BuilderEntry, said = true): Promise<Transformed | undefined> => {
    const done = model.name === symbolModel ? fragmentOf(entry) : transformEntry(model, entry, context);
    if (!done) return undefined;
    await addInline(done.inlineAssets);
    const path = renumbered.get(entry.id);
    if (path !== undefined && typeof done.entry.data.path === "string") {
      if (said) notes.add("path.renumbered", "path", "pages whose path another page had, given a numbered suffix", `${entry.id}: ${done.entry.data.path} → ${path}`);
      done.entry.data.path = path;
    }
    for (const stub of done.stubs) if (!stubs.has(stub.id)) stubs.set(stub.id, stub.model);
    return done;
  };
  // DRAFT-2: the rewrites taken, read once: there are few.
  const rewriteBodies = new Map<string, BuilderEntry>();
  const taken = new Set([...rewriteOf.values()].map((rewrite) => rewrite.id));
  for (const name of new Set([...rewriteOf.values()].map((rewrite) => rewrite.model))) {
    for await (const entry of entriesOf(source, name, true)) if (taken.has(entry.id)) rewriteBodies.set(rewriteTarget.get(entry.id)!, entry);
  }
  /** A published entry as it is loaded, with its rewrite as its draft; a draft as it is loaded, published if DRAFT-3 says so. */
  const transform = async (model: BuilderModel, entry: BuilderEntry): Promise<Transformed | undefined> => {
    const done = await transformOne(model, entry);
    if (!done) return undefined;
    const targets = new Set(done.waiting);
    const rewrite = entry.published === "published" ? rewriteBodies.get(entry.id) : undefined;
    const changes = rewrite ? await transformOne(model, { ...rewrite, id: entry.id, published: "published" }, false) : undefined;
    if (changes) {
      done.entry.draft = { data: changes.entry.data, ...(rewrite!.lastUpdated !== undefined ? { updatedAt: rewrite!.lastUpdated } : {}) };
      for (const target of changes.waiting) targets.add(target);
    }
    if (targets.size > 0) waiting[entry.id] = { model: model.name, targets: [...targets].sort() };
    else delete waiting[entry.id];
    return done;
  };
  /** A draft from the export as the load takes it, or nothing: a rewrite goes with its entry, and a merged one goes. */
  const asDraft = (entry: BuilderEntry): BuilderEntry | undefined =>
    rewriteTarget.has(entry.id) || mergedAway(entry.id) ? undefined : { ...entry, published: placedSymbols.has(entry.id) ? "published" : "draft" };

  let streamEnded = 0;
  async function* stream() {
    for (const name of chosen) {
      const modelStarted = performance.now();
      const model = byName.get(name)!;
      const total = options.analysis.models[name]?.entries ?? 0;
      const every = Math.max(1, Math.floor(total / sample));
      let read = 0;
      for await (const entry of entriesOf(source, name)) {
        // A sampled entry's notes are kept by path, for the round trip.
        if (mergedAway(entry.id)) {
          read++;
          continue;
        }
        const sampled = read % every === 0 && samples.size < sample * chosen.length;
        if (sampled) noted.set(entry.id, new Set());
        // One whose references waited is written again once some of them can be had: what it becomes has changed.
        const done = await transform(model, entry);
        const alternate = options.merge?.[name]?.alternate;
        const names = merges.names.get(entry.id);
        if (done && alternate && names) {
          const had = Array.isArray(done.entry.data[alternate]) ? (done.entry.data[alternate] as unknown[]) : [];
          done.entry.data[alternate] = [...had, ...names];
        }
        if (sampled && done) samples.set(entry.id, { model: name, entry, type: done.entry.type });
        else if (sampled) noted.delete(entry.id);
        read++;
        if (done?.entry.draft && report.drafts?.[name]) report.drafts[name].changes++;
        if (done) yield done.entry;
      }
      for await (const each of entriesOf(source, name, true)) {
        const counts = report.drafts?.[name];
        const entry = asDraft(each);
        if (!entry) {
          if (counts && rewriteTarget.has(each.id) && !taken.has(each.id)) counts.leftOut++;
          continue;
        }
        const done = await transform(model, entry);
        if (!done) continue;
        if (entry.published === "published") notes.add(`draft.symbol-published.${name}`, "folded", "draft symbols a published entry places, loaded published (DRAFT-3)", entry.id);
        if (counts) counts[entry.published === "published" ? "published" : "drafts"]++;
        yield done.entry;
      }
      seen.set(name, read);
      modelMs[name] = performance.now() - modelStarted;
      log(`  ${name}: ${read} in ${(modelMs[name] / 1000).toFixed(1)} s`);
    }
    // Entries the export doesn't have, made as stubs: each required field holds a stand-in of its kind (SAFE-12).
    for (const [id, model] of stubs) {
      const type = mapping.models[model];
      const def = type ? config.types.get(type) : undefined;
      if (!type || !def) continue;
      const data = stubData(def.fields);
      if (config.pages.has(type)) data.path = `/missing/${id}`;
      notes.add("reference.stub", "dangling", "stub entries made for references to entries the export doesn't have", id);
      yield { id, type, data, published: false };
    }
    streamEnded = performance.now();
  }

  const streamStarted = performance.now();
  // How many entries the stream reads, for the progress lines (the stubs come on top, and are few).
  const entriesTotal = chosen.reduce((sum, name) => sum + (options.analysis.models[name]?.entries ?? 0), 0);
  const imports = { source: SOURCE, ...(options.overwriteEdits ? { overwriteEdits: true } : {}), ...(options.purgeEverything ? { purge: "everything" as const } : {}) };
  const result = await cms.importEntries(stream(), { ...imports, batchSize: options.batchSize ?? 250, onBatch: (progress) => log(`    ${Math.min(entriesTotal, progress.loaded + progress.unchanged + progress.skipped)} of ${entriesTotal} entries: ${progress.loaded} loaded, ${progress.unchanged} unchanged, ${progress.skipped} skipped`) });
  const skippedById = new Map(result.skipped.map((skip) => [skip.id, skip]));
  const modelOf = (type: string) => Object.entries(mapping.models).find(([, each]) => each === type)?.[0];
  for (const skip of result.skipped.filter((each) => drafted.has(each.id))) {
    notes.add(`draft.refused.${skip.type}`, "lossy", "drafts a save would refuse, not loaded", `${skip.id}: ${skip.issues.map((issue) => `${issue.path} ${issue.message}`).join("; ")}`);
    const counts = report.drafts?.[modelOf(skip.type) ?? ""];
    if (counts) {
      counts[placedSymbols.has(skip.id) ? "published" : "drafts"]--;
      counts.leftOut++;
    }
  }
  for (const refused of result.draftsRefused) {
    notes.add(`draft.changes-refused.${refused.type}`, "lossy", "rewrites a save would refuse, not loaded as their entry's changes", `${refused.id}: ${refused.issues.map((issue) => `${issue.path} ${issue.message}`).join("; ")}`);
    const counts = report.drafts?.[modelOf(refused.type) ?? ""];
    if (counts) {
      counts.changes--;
      counts.leftOut++;
    }
  }
  for (const skip of result.skipped.filter((each) => !drafted.has(each.id))) notes.add(`entry.refused.${skip.type}`, "lossy", `${skip.type} entries a save would refuse, not loaded: ${skip.issues[0] ? `${skip.issues[0].path} ${skip.issues[0].message}` : ""}`, `${skip.id}: ${skip.issues.map((issue) => `${issue.path} ${issue.message}`).join("; ")}`);
  for (const warning of result.warnings) notes.add("entry.warning", "lossy", "entries loaded with something to say", `${warning.id} ${warning.message}`);
  const conflicts = [...result.conflicts];
  for (const conflict of result.conflicts) notes.add(`entry.conflict.${conflict.type}`, "conflict", `${conflict.type} entries changed in the CMS, kept as they are (--overwrite-edits replaces them)`, `${conflict.id} ${conflict.message}`);

  marks.stream = (streamEnded || performance.now()) - streamStarted;
  marks.finish = performance.now() - (streamEnded || performance.now());
  const waitingStarted = performance.now();
  // References that waited for an entry loaded now: their entries again, in full.
  const now = new Set((await cms.db.query<{ id: string }>("select id from cms_entries")).rows.map((row) => row.id));
  for (const id of now) loadedIds.add(id);
  const ready = Object.entries(waiting).filter(([id, wait]) => now.has(id) && wait.targets.every((target) => now.has(target)));
  if (ready.length > 0) {
    const byModel = new Map<string, Set<string>>();
    for (const [id, wait] of ready) (byModel.get(wait.model) ?? byModel.set(wait.model, new Set()).get(wait.model)!).add(id);
    async function* again() {
      for (const [name, ids] of byModel) {
        const model = byName.get(name);
        if (!model) continue;
        for await (const each of everyEntryOf(source, name)) {
          const entry = each.published === "published" ? each : asDraft(each);
          if (!entry || !ids.has(entry.id)) continue;
          const done = await transform(model, entry);
          if (done) yield done.entry;
        }
      }
    }
    const filled = await cms.importEntries(again(), { ...imports, batchSize: options.batchSize ?? 250 });
    log(`  references filled in on ${filled.loaded} entries`);
  }
  for (const [id, wait] of Object.entries(waiting)) notes.add(`reference.waiting.${wait.model}`, "dangling", `${wait.model} entries with references to entries not loaded yet; filled in when those are`, `${id} → ${wait.targets.slice(0, 3).join(", ")}`);

  marks.waiting = performance.now() - waitingStarted;
  const removalsStarted = performance.now();
  // LOAD-2 and SAFE-3: what the export no longer has goes, one entry at a time: only entries an import brought in,
  // never ones made in the CMS. One edited here since is kept and said; one still referenced stays, and is tried again
  // on the next sync, since its provenance stays too.
  const imported = await cms.importedEntries(SOURCE);
  for (const name of chosen) {
    const type = mapping.models[name]!;
    const present = new Set(options.index.filter((entry) => entry.model === name && !mergedAway(entry.id)).map((entry) => entry.id));
    const gone = imported.filter((entry) => entry.type === type && !present.has(entry.id) && !stubs.has(entry.id));
    for (const entry of gone.filter((each) => each.edited && !options.overwriteEdits)) {
      conflicts.push({ id: entry.id, type, message: "was edited in the CMS, and the export no longer has it" });
      notes.add(`entry.conflict.${type}`, "conflict", `${type} entries changed in the CMS, kept as they are (--overwrite-edits replaces them)`, `${entry.id} was edited in the CMS, and the export no longer has it`);
    }
    const { removed, refused } = await cms.removeEntries(
      gone.filter((each) => !each.edited || options.overwriteEdits).map((each) => each.id),
      options.purgeEverything ? { purge: "everything" } : {},
    );
    for (const refusal of refused) notes.add("removal.refused", "dangling", "entries the export no longer has, kept because something references them; tried again on the next sync", refusal.message);
    const types = options.index.filter((entry) => entry.model === name).length;
    report.models[name] = { read: seen.get(name) ?? 0, loaded: 0, unchanged: 0, skipped: 0, removed: removed.length, conflicts: 0 };
    options.state.loaded[name] = { at: new Date().toISOString(), entries: types };
  }
  const conflicted = new Set(conflicts.map((conflict) => conflict.id));
  for (const conflict of conflicts) {
    const model = Object.entries(mapping.models).find(([, type]) => type === conflict.type)?.[0];
    if (model && report.models[model]) report.models[model].conflicts++;
  }
  for (const skip of result.skipped) {
    const model = Object.entries(mapping.models).find(([, type]) => type === skip.type)?.[0];
    if (model && report.models[model]) report.models[model].skipped++;
  }
  const loadedNow = new Set(result.tags);
  for (const entry of options.index) {
    const counts = report.models[entry.model];
    if (!counts || skippedById.has(entry.id) || conflicted.has(entry.id)) continue;
    if (loadedNow.has(entry.id)) counts.loaded++;
    else counts.unchanged++;
  }

  // UMODEL-4: each region from its model's entry, as one fragment the import owns. A region made empty, or holding what
  // this import would write, is taken over; one edited in the CMS since is kept and said.
  for (const [name, from] of Object.entries(options.regions ?? {})) {
    const region = config.regions.get(name);
    const component = region?.component ? config.components.get(region.component) : undefined;
    if (!region || !component) throw new Error(`import.config.ts fills the region "${name}", which the layout has no component region of that name for.`);
    let entry: BuilderEntry | undefined;
    for await (const each of entriesOf(source, from.model)) if (!entry || (each.published === "published" && entry.published !== "published")) entry = each;
    if (!entry) {
      notes.add(`region.empty.${name}`, "unmapped", "regions whose model has no entry, left as they are", name);
      continue;
    }
    const convert = makeConverter(context, newScope(entry.id, from.model));
    const props = Object.fromEntries(
      Object.entries(from.props(entry.data ?? {})).flatMap(([key, given]) => {
        const field = component.props[key];
        const value = field ? convert.value(field, given, key) : given;
        return value === undefined ? [] : [[key, value]];
      }),
    );
    const fragment = { id: region.fragment, type: FRAGMENT_TYPE, data: { name: region.label, blocks: [regionBlock(region, props)], params: [] }, published: true, ...(entry.lastUpdated !== undefined ? { updatedAt: entry.lastUpdated } : {}) };
    const owned = imported.some((each) => each.id === region.fragment);
    const now = await cms.get(region.fragment, "published");
    const stored = (now?.data.blocks as { props?: unknown }[] | undefined)?.[0]?.props;
    const takeOver = !owned && (!now || stored === undefined || Object.keys(stored as object).length === 0 || JSON.stringify(sorted(stored)) === JSON.stringify(sorted(props)));
    const written = await cms.importEntries([fragment], { ...imports, ...(takeOver ? { overwriteEdits: true } : {}) });
    for (const conflict of written.conflicts) notes.add(`region.kept.${name}`, "conflict", "regions changed in the CMS since the import filled them, kept as they are (--overwrite-edits replaces them)", `${conflict.id} ${conflict.message}`);
    for (const skip of written.skipped) notes.add(`region.refused.${name}`, "lossy", "regions a save would refuse, not filled", `${skip.id}: ${skip.issues.map((issue) => `${issue.path} ${issue.message}`).join("; ")}`);
    if (written.loaded > 0) notes.add(`region.filled.${name}`, "folded", `regions filled from their model's entry (${from.model})`, region.fragment);
  }
  marks.removals = performance.now() - removalsStarted;
  // UNIQUE-1: a value a unique field holds in more than one entry is loaded as Builder has it, and said here.
  for (const def of config.types.values()) {
    for (const [field, declared] of Object.entries(def.fields)) {
      if (!declared.options.unique) continue;
      const column = quote(columnName(field));
      const { rows } = await cms.db.query<{ value: string; ids: string[] }>(
        `select ${column}::text as value, array_agg(distinct entry_id order by entry_id) as ids from ${quote(tableName(def.name))} where ${column} is not null and trim(${column}::text) <> '' group by ${column} having count(distinct entry_id) > 1 order by 1`,
      );
      for (const row of rows) notes.add(`value.not-unique.${def.name}.${field}`, "conflict", `${def.name} entries holding the same ${field}, which is unique: loaded as they are, to be settled in the CMS`, `${row.value}: ${row.ids.join(", ")}`);
    }
  }
  const roundTripStarted = performance.now();
  // IMP-4 and TEST-5: each sampled source entry, leaf by leaf, against what storage holds. Refusals and entries kept
  // as edited in the CMS are explained already.
  for (const [id, { model, entry, type }] of samples) {
    if (skippedById.has(id) || conflicted.has(id)) continue;
    const stored = await cms.get(id, entry.published === "published" ? "published" : "draft");
    const compared = compareWithSource(model, entry, stored?.data, { config, mapping, palette, symbol: (each) => symbols.get(each), noted: noted.get(id) ?? new Set(), waiting: new Set(waiting[id]?.targets ?? []), ...(site ? { site } : {}) });
    report.roundTrip.entries++;
    report.roundTrip.leaves += compared.leaves;
    report.roundTrip.carried += compared.carried;
    report.roundTrip.covered += compared.covered;
    report.roundTrip.differences += compared.differences.length;
    for (const difference of compared.differences) notes.add(`roundtrip.${type}`, "lossy", `values in ${model} entries that are neither where the mapping puts them nor covered by a note`, `${id} ${difference}`);
  }
  marks.roundTrip = performance.now() - roundTripStarted;
  if (site) report.links = site.report();
  for (const [name, ms] of Object.entries(modelMs)) if (report.models[name]) report.models[name].ms = Math.round(ms);
  report.timings = { ...Object.fromEntries(Object.entries(marks).map(([key, ms]) => [key, Math.round(ms)])), total: Math.round(performance.now() - began) } as NonNullable<LoadReport["timings"]>;
  report.peakRss = Math.max(peak, process.memoryUsage().rss);
  return report;
  } finally {
    clearInterval(sampler);
  }
}
