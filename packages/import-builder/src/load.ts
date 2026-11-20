import { fieldsOf, isRef, itemOf, type AnyField, type CmsConfig } from "@cms/core";
import { tableName } from "@cms/core/server";
import type { AssetLibrary } from "@cms/core/assets";
import type { Cms } from "@cms/core/server";
import type { Analysis, IndexEntry } from "./analyze";
import { ASSET_URL, type BuilderEntry, type BuilderModel } from "./builder";
import type { GeneratedMapping } from "./generate";
import type { Issue, IssueKind } from "./report";
import type { ExportSource } from "./source";
import { blocksOf, type BlockContext, type SymbolParams } from "./blocks";
import { htmlToDoc } from "./richtext";
import { makeConverter, newScope, transformEntry, type InlineAsset, type Notes, type Scope, type TransformContext, type Transformed } from "./transform";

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
  /** LOAD-3: the asset files, and the library to put them in. */
  assets?: { source: ExportSource; library: AssetLibrary };
  /** Inline images found in the content go in the library too, when there is one. */
  library?: AssetLibrary;
  batchSize?: number;
  /** IMP-4: how many entries per model to compare with their source. */
  sample?: number;
  log?: (line: string) => void;
}

export interface LoadReport {
  models: Record<string, { read: number; loaded: number; unchanged: number; skipped: number; removed: number; conflicts: number; ms?: number }>;
  /** SCALE-1: how long each part took, in ms, and the most memory the process held, in bytes. */
  timings?: { assets: number; stream: number; finish: number; waiting: number; removals: number; roundTrip: number; total: number };
  peakRss?: number;
  assets: { uploaded: number; existing: number; refused: number; inline: number };
  roundTrip: { checked: number; differences: number };
  issues: Record<string, Issue>;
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

/** Counts what the transform and the load can't carry over, with up to ten samples each. */
function notesInto(issues: Record<string, Issue>): Notes {
  return {
    add(key: string, kind: IssueKind, about: string, sample: string) {
      const issue = (issues[key] ??= { kind, about, count: 0, samples: [] });
      issue.count++;
      if (issue.samples.length < 10 && !issue.samples.includes(sample)) issue.samples.push(sample);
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

/** A model's entries, as the export holds them. */
async function* entriesOf(source: ExportSource, model: string): AsyncGenerator<BuilderEntry> {
  const path = `content/${model}.ndjson.gz`;
  if (!(await source.has(path))) return;
  for await (const line of source.lines(path)) yield JSON.parse(line) as BuilderEntry;
}

/** LOAD-3: Builder's downloaded files into the library, by their asset id, with their names and folders. Returns what is in it. */
async function loadAssets(options: LoadOptions, source: ExportSource, report: LoadReport, notes: Notes): Promise<Set<string>> {
  const { rows } = await options.cms.db.query<{ id: string }>("select id from cms_entries where type = 'asset'");
  const library = new Set(rows.map((row) => row.id));
  if (!options.assets) return library;
  const { source: files, library: target } = options.assets;
  const json = async <T>(path: string, fallback: T): Promise<T> => ((await files.has(path)) ? ((JSON.parse(await files.text(path)) as T) ?? fallback) : (await source.has(path)) ? (JSON.parse(await source.text(path)) as T) : fallback);
  const manifest = await json<Record<string, { file: string | null; status: number | string }>>("assets/download-manifest.json", {});
  const described = await json<Record<string, { name?: string; folder?: string }>>("assets/library-assets.json", {});
  const folders = await json<{ id: string; name: string; parentFolder: string | null }[]>("assets/library-folders.json", []);
  const folderById = new Map(folders.map((folder) => [folder.id, folder]));
  const folderPath = (id: string | undefined): string | undefined => {
    const names: string[] = [];
    for (let at = id ? folderById.get(id) : undefined; at && names.length < 10; at = at.parentFolder ? folderById.get(at.parentFolder) : undefined) names.unshift(at.name);
    return names.length > 0 ? names.join("/") : undefined;
  };
  const downloads = new Map<string, string>();
  for (const [url, record] of Object.entries(manifest)) {
    const asset = new RegExp(ASSET_URL.source).exec(url)?.[1];
    if (asset && record.status === 200 && record.file && !downloads.has(asset)) downloads.set(asset, record.file);
  }
  for (const [asset, name] of [...downloads].sort(([a], [b]) => (a < b ? -1 : 1))) {
    if (library.has(asset)) {
      report.assets.existing++;
      continue;
    }
    const path = `assets/files/${name}`;
    if (!(await files.has(path))) continue;
    try {
      const folder = folderPath(described[asset]?.folder);
      await target.upload({ name: described[asset]?.name || name, data: await files.bytes(path) }, { id: asset, ...(folder ? { folder } : {}) });
      library.add(asset);
      report.assets.uploaded++;
    } catch (error) {
      report.assets.refused++;
      notes.add("asset.refused", "asset", "downloaded files the library refused (kind or size), kept as their addresses", `${asset}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  return library;
}

/** Where two values first differ, as a JSON path, and what each holds there. */
function firstDifference(want: unknown, got: unknown, path = ""): string | undefined {
  if (JSON.stringify(want) === JSON.stringify(got)) return undefined;
  if (Array.isArray(want) && Array.isArray(got)) {
    for (let index = 0; index < Math.max(want.length, got.length); index++) {
      const found = firstDifference(want[index], got[index], `${path}[${index}]`);
      if (found) return found;
    }
  }
  if (want && got && typeof want === "object" && typeof got === "object" && !Array.isArray(want) && !Array.isArray(got)) {
    for (const key of new Set([...Object.keys(want), ...Object.keys(got)])) {
      const found = firstDifference((want as Record<string, unknown>)[key], (got as Record<string, unknown>)[key], `${path}.${key}`);
      if (found) return found;
    }
  }
  return `${path || "."}: ${JSON.stringify(want)?.slice(0, 60)} ≠ ${JSON.stringify(got)?.slice(0, 60)}`;
}

const sorted = (value: unknown): unknown =>
  Array.isArray(value) ? value.map(sorted) : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)).map(([key, inner]) => [key, sorted(inner)])) : value;

/**
 * Loads an export into an app (LOAD-1 to LOAD-4): assets, then the chosen models' entries as one stream in dependency
 * order, then the references that waited for entries loaded since. Running it again changes only what changed.
 */
export async function load(source: ExportSource, options: LoadOptions): Promise<LoadReport> {
  const { cms, mapping } = options;
  const config = cms.config;
  const log = options.log ?? (() => {});
  const report: LoadReport = { models: {}, assets: { uploaded: 0, existing: 0, refused: 0, inline: 0 }, roundTrip: { checked: 0, differences: 0 }, issues: {} };
  const began = performance.now();
  let peak = process.memoryUsage().rss;
  const sampler = setInterval(() => void (peak = Math.max(peak, process.memoryUsage().rss)), 250);
  const modelMs: Record<string, number> = {};
  const marks = { assets: 0, stream: 0, finish: 0, waiting: 0, removals: 0, roundTrip: 0 };
  try {
  const notes = notesInto(report.issues);
  const models = JSON.parse(await source.text("schema/models.json")) as BuilderModel[];
  const byName = new Map(models.map((model) => [model.name, model]));
  const all = models.map((model) => model.name).filter((name) => mapping.models[name] && mapping.models[name] !== "fragment");
  const unknown = (options.models ?? []).filter((name) => !byName.has(name));
  if (unknown.length > 0) throw new Error(`The export has no model named ${unknown.join(", ")}.`);
  // Symbols are fragments, which pages place: they come first in every load (and are left alone when unchanged).
  const symbolModel = models.find((model) => mapping.models[model.name] === "fragment")?.name;
  const chosen = [...(symbolModel ? [symbolModel] : []), ...loadOrder(config, mapping, options.models ? all.filter((name) => options.models!.includes(name)) : all)];

  const assetsStarted = performance.now();
  const assets = await loadAssets(options, source, report, notes);
  marks.assets = performance.now() - assetsStarted;
  if (options.assets) log(`Assets: ${report.assets.uploaded} added, ${report.assets.existing} already there, ${report.assets.refused} refused.`);
  const library = options.assets?.library ?? options.library;

  // Palette tokens by their colors, for color fields.
  const palette = new Map<string, string>();
  for (const [name, value] of Object.entries(config.tokens)) if (name.startsWith("palette.") && typeof value === "string") palette.set(value.toLowerCase(), name);
  // A retired palette's colors are their successors' tokens (OWN-4).
  for (const [value, name] of Object.entries(config.richText.colorAliases ?? {})) if (name in config.tokens) palette.set(value.toLowerCase(), name);

  const indexIds = new Set(options.index.map((entry) => entry.id));
  const inLoad = new Set(options.index.filter((entry) => chosen.includes(entry.model)).map((entry) => entry.id));
  const loadedIds = new Set((await cms.db.query<{ id: string }>("select id from cms_entries")).rows.map((row) => row.id));
  const finalPaths = await renumberPaths(cms, options.analysis, options.index);
  const byPath = new Map(options.index.filter((entry) => entry.path !== undefined).map((entry) => [finalPaths.get(entry.id) ?? entry.path!, { id: entry.id, model: entry.model }]));
  const modelById = new Map(options.index.map((entry) => [entry.id, entry.model]));
  const context: TransformContext = {
    config,
    mapping,
    available: (id) => inLoad.has(id) || loadedIds.has(id),
    exists: (id) => indexIds.has(id),
    pages: { at: (path) => byPath.get(path), model: (id) => modelById.get(id) },
    assets,
    palette,
    dangling: options.dangling ?? "null",
    inlineAssets: (options.assets?.library ?? options.library) !== undefined,
    notes,
  };
  // MAP-4: rich text through the field's own options, so what it allows is what comes over.
  const themes = new Set(Object.keys(config.richText.highlightThemes ?? {}));
  const richText = (scope: Scope, notesTo: Notes) => (html: string, field: AnyField) =>
    htmlToDoc(html, {
      styles: (field as AnyField & { styles?: import("@cms/core").RichTextStyleOptions }).styles ?? {},
      tokens: config.tokens as Record<string, string | number>,
      rules: config.richText,
      themes,
      assets,
      leftover: (kind) => notesTo.add(`richtext.${kind}`, "lossy", `rich text: ${kind}, left out`, scope.entry),
    });
  // MAP-5: each symbol's parameters, read from the plain state bindings inside it, before anything places it.
  const symbols = new Map<string, SymbolParams>();
  const blockContext = (scope: Scope, notesTo: Notes, bindings?: BlockContext["bindings"]): BlockContext => ({
    config,
    mapping,
    convert: makeConverter(context, scope),
    notes: notesTo,
    palette,
    symbol: (id) => symbols.get(id),
    richText: richText(scope, notesTo),
    ...(bindings ? { bindings } : {}),
    at: scope.entry,
    anchors: (scope.anchors ??= new Set()),
  });
  context.richText = (html, field, at) => richText(newScope(at.entry, at.model), notes)(html, field);
  context.blocks = (elements, scope) => blocksOf(elements, blockContext(scope, notes));
  const quiet: Notes = { add: () => {} };
  if (symbolModel) {
    for await (const entry of entriesOf(source, symbolModel)) {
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
    for (const key of ["inputs", "cssCode", "jsCode"]) if (entry.data?.[key] !== undefined && entry.data?.[key] !== null && entry.data?.[key] !== "" && !(Array.isArray(entry.data?.[key]) && (entry.data[key] as unknown[]).length === 0)) notes.add(`symbol.${key}`, "lossy", `symbols' ${key}, dropped`, entry.id);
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
  const samples = new Map<string, Transformed["entry"]>();
  const stubs = new Map<string, string>();
  const waiting = options.state.waiting;
  const seen = new Map<string, number>();
  const transform = async (model: BuilderModel, entry: BuilderEntry): Promise<Transformed | undefined> => {
    const done = model.name === symbolModel ? fragmentOf(entry) : transformEntry(model, entry, context);
    if (!done) return undefined;
    await addInline(done.inlineAssets);
    const path = renumbered.get(entry.id);
    if (path !== undefined && typeof done.entry.data.path === "string") {
      notes.add("path.renumbered", "path", "pages whose path another page had, given a numbered suffix", `${entry.id}: ${done.entry.data.path} → ${path}`);
      done.entry.data.path = path;
    }
    for (const stub of done.stubs) if (!stubs.has(stub.id)) stubs.set(stub.id, stub.model);
    if (done.waiting.length > 0) waiting[entry.id] = { model: model.name, targets: done.waiting };
    else delete waiting[entry.id];
    return done;
  };

  let streamEnded = 0;
  async function* stream() {
    for (const name of chosen) {
      const modelStarted = performance.now();
      const model = byName.get(name)!;
      const total = options.analysis.models[name]?.entries ?? 0;
      const every = Math.max(1, Math.floor(total / sample));
      let read = 0;
      for await (const entry of entriesOf(source, name)) {
        // One whose references waited is written again once some of them can be had: what it becomes has changed.
        const done = await transform(model, entry);
        if (read % every === 0 && samples.size < sample * chosen.length && done) samples.set(entry.id, done.entry);
        read++;
        if (done) yield done.entry;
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
  const imports = { source: SOURCE, ...(options.overwriteEdits ? { overwriteEdits: true } : {}) };
  const result = await cms.importEntries(stream(), { ...imports, batchSize: options.batchSize ?? 250, onBatch: (progress) => log(`    ${progress.loaded} loaded, ${progress.unchanged} unchanged, ${progress.skipped} skipped`) });
  const skippedById = new Map(result.skipped.map((skip) => [skip.id, skip]));
  for (const skip of result.skipped) notes.add(`entry.refused.${skip.type}`, "lossy", `${skip.type} entries a save would refuse, not loaded: ${skip.issues[0] ? `${skip.issues[0].path} ${skip.issues[0].message}` : ""}`, `${skip.id}: ${skip.issues.map((issue) => `${issue.path} ${issue.message}`).join("; ")}`);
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
        for await (const entry of entriesOf(source, name)) {
          if (!ids.has(entry.id)) continue;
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
    const present = new Set(options.index.filter((entry) => entry.model === name).map((entry) => entry.id));
    const gone = imported.filter((entry) => entry.type === type && !present.has(entry.id) && !stubs.has(entry.id));
    for (const entry of gone.filter((each) => each.edited && !options.overwriteEdits)) {
      conflicts.push({ id: entry.id, type, message: "was edited in the CMS, and the export no longer has it" });
      notes.add(`entry.conflict.${type}`, "conflict", `${type} entries changed in the CMS, kept as they are (--overwrite-edits replaces them)`, `${entry.id} was edited in the CMS, and the export no longer has it`);
    }
    const { removed, refused } = await cms.removeEntries(gone.filter((each) => !each.edited || options.overwriteEdits).map((each) => each.id));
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

  marks.removals = performance.now() - removalsStarted;
  const roundTripStarted = performance.now();
  // IMP-4: the sampled entries, compared field by field with what their source becomes. Refusals are explained already.
  for (const [id, expected] of samples) {
    if (skippedById.has(id)) continue;
    const actual = await cms.get(id, expected.published ? "published" : "draft");
    report.roundTrip.checked++;
    const def = config.types.get(expected.type);
    for (const name of Object.keys(def?.fields ?? {})) {
      const want = JSON.stringify(sorted(expected.data[name] ?? null));
      const got = JSON.stringify(sorted(actual?.data[name] ?? null));
      if (want === got) continue;
      report.roundTrip.differences++;
      notes.add(`roundtrip.${expected.type}`, "lossy", `${expected.type} fields that read back differently from their source`, `${id}.${name}${firstDifference(sorted(expected.data[name] ?? null), sorted(actual?.data[name] ?? null)) ?? ""}`);
    }
  }
  marks.roundTrip = performance.now() - roundTripStarted;
  for (const [name, ms] of Object.entries(modelMs)) if (report.models[name]) report.models[name].ms = Math.round(ms);
  report.timings = { ...Object.fromEntries(Object.entries(marks).map(([key, ms]) => [key, Math.round(ms)])), total: Math.round(performance.now() - began) } as NonNullable<LoadReport["timings"]>;
  report.peakRss = Math.max(peak, process.memoryUsage().rss);
  return report;
  } finally {
    clearInterval(sampler);
  }
}
