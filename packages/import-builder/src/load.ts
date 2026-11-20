import { fieldsOf, isRef, itemOf, type AnyField, type CmsConfig } from "@cms/core";
import type { AssetLibrary } from "@cms/core/assets";
import type { Cms } from "@cms/core/server";
import type { Analysis, IndexEntry } from "./analyze";
import { ASSET_URL, type BuilderEntry, type BuilderModel } from "./builder";
import type { GeneratedMapping } from "./generate";
import type { Issue, IssueKind } from "./report";
import type { ExportSource } from "./source";
import { transformEntry, type InlineAsset, type Notes, type TransformContext, type Transformed } from "./transform";

/** What a load leaves for the next: the references still waiting for their targets, and what was loaded when. */
export interface LoadState {
  version: 1;
  /** By entry: its model, and the entries it points at that weren't loaded yet. */
  waiting: Record<string, { model: string; targets: string[] }>;
  loaded: Record<string, { at: string; entries: number }>;
}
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
  models: Record<string, { read: number; loaded: number; unchanged: number; skipped: number; removed: number }>;
  assets: { uploaded: number; existing: number; refused: number; inline: number };
  roundTrip: { checked: number; differences: number };
  issues: Record<string, Issue>;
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
  const notes = notesInto(report.issues);
  const models = JSON.parse(await source.text("schema/models.json")) as BuilderModel[];
  const byName = new Map(models.map((model) => [model.name, model]));
  const all = models.map((model) => model.name).filter((name) => mapping.models[name] && mapping.models[name] !== "fragment");
  const unknown = (options.models ?? []).filter((name) => !byName.has(name));
  if (unknown.length > 0) throw new Error(`The export has no model named ${unknown.join(", ")}.`);
  const chosen = loadOrder(config, mapping, options.models ? all.filter((name) => options.models!.includes(name)) : all);

  const assets = await loadAssets(options, source, report, notes);
  if (options.assets) log(`Assets: ${report.assets.uploaded} added, ${report.assets.existing} already there, ${report.assets.refused} refused.`);
  const library = options.assets?.library ?? options.library;

  // Palette tokens by their colors, for color fields.
  const palette = new Map<string, string>();
  for (const [name, value] of Object.entries(config.tokens)) if (name.startsWith("palette.") && typeof value === "string") palette.set(value.toLowerCase(), name);

  const indexIds = new Set(options.index.map((entry) => entry.id));
  const inLoad = new Set(options.index.filter((entry) => chosen.includes(entry.model)).map((entry) => entry.id));
  const loadedIds = new Set((await cms.db.query<{ id: string }>("select id from cms_entries")).rows.map((row) => row.id));
  const context: TransformContext = {
    config,
    mapping,
    available: (id) => inLoad.has(id) || loadedIds.has(id),
    exists: (id) => indexIds.has(id),
    assets,
    palette,
    dangling: options.dangling ?? "null",
    inlineAssets: (options.assets?.library ?? options.library) !== undefined,
    notes,
  };

  // MAP-6: a path more than one page has goes to the first by id; the others get a numbered suffix.
  const renumbered = new Map<string, string>();
  for (const [model, byPath] of Object.entries(options.analysis.duplicatePaths)) {
    if (!chosen.includes(model)) continue;
    for (const [path, ids] of Object.entries(byPath)) {
      [...ids].sort().slice(1).forEach((id, index) => renumbered.set(id, `${path.replace(/\/$/, "")}-${index + 2}`));
    }
  }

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
    const done = transformEntry(model, entry, context);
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

  async function* stream() {
    for (const name of chosen) {
      const model = byName.get(name)!;
      const total = options.analysis.models[name]?.entries ?? 0;
      const every = Math.max(1, Math.floor(total / sample));
      let read = 0;
      for await (const entry of entriesOf(source, name)) {
        // One whose references waited is written again, unchanged or not, once some of them can be had.
        const before = waiting[entry.id]?.targets.length;
        const done = await transform(model, entry);
        if (read % every === 0 && samples.size < sample * chosen.length && done) samples.set(entry.id, done.entry);
        read++;
        if (done) yield before !== undefined && done.waiting.length < before ? { ...done.entry, force: true } : done.entry;
      }
      seen.set(name, read);
      log(`  ${name}: ${read}`);
    }
    // Entries the export doesn't have, made as stubs: their required text says so.
    for (const [id, model] of stubs) {
      const type = mapping.models[model];
      const def = type ? config.types.get(type) : undefined;
      if (!type || !def) continue;
      const data: Record<string, unknown> = {};
      for (const [name, field] of Object.entries(def.fields)) if (field.options.required && field.kind === "text") data[name] = "(missing from the export)";
      if (config.pages.has(type)) data.path = `/missing/${id}`;
      notes.add("reference.stub", "dangling", "stub entries made for references to entries the export doesn't have", id);
      yield { id, type, data, published: false };
    }
  }

  const result = await cms.importEntries(stream(), { batchSize: options.batchSize ?? 250, onBatch: (progress) => log(`    ${progress.loaded} loaded, ${progress.unchanged} unchanged, ${progress.skipped} skipped`) });
  const skippedById = new Map(result.skipped.map((skip) => [skip.id, skip]));
  for (const skip of result.skipped) notes.add(`entry.refused.${skip.type}`, "lossy", `${skip.type} entries a save would refuse, not loaded: ${skip.issues[0] ? `${skip.issues[0].path} ${skip.issues[0].message}` : ""}`, `${skip.id}: ${skip.issues.map((issue) => `${issue.path} ${issue.message}`).join("; ")}`);
  for (const warning of result.warnings) notes.add("entry.warning", "lossy", "entries loaded with something to say", `${warning.id} ${warning.message}`);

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
          if (done) yield { ...done.entry, force: true };
        }
      }
    }
    const filled = await cms.importEntries(again(), { batchSize: options.batchSize ?? 250 });
    log(`  references filled in on ${filled.loaded} entries`);
  }
  for (const [id, wait] of Object.entries(waiting)) notes.add(`reference.waiting.${wait.model}`, "dangling", `${wait.model} entries with references to entries not loaded yet; filled in when those are`, `${id} → ${wait.targets.slice(0, 3).join(", ")}`);

  // LOAD-2: what the export no longer has goes.
  for (const name of chosen) {
    const type = mapping.models[name]!;
    const present = new Set(options.index.filter((entry) => entry.model === name).map((entry) => entry.id));
    const { rows } = await cms.db.query<{ id: string }>("select id from cms_entries where type = $1", [type]);
    const gone = rows.map((row) => row.id).filter((id) => !present.has(id) && !stubs.has(id));
    let removed = 0;
    if (gone.length > 0) {
      try {
        removed = await cms.removeEntries(gone);
      } catch (error) {
        notes.add("removal.refused", "dangling", "entries the export no longer has, kept because something references them", `${name}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    const types = options.index.filter((entry) => entry.model === name).length;
    report.models[name] = { read: seen.get(name) ?? 0, loaded: 0, unchanged: 0, skipped: 0, removed };
    options.state.loaded[name] = { at: new Date().toISOString(), entries: types };
  }
  for (const skip of result.skipped) {
    const model = Object.entries(mapping.models).find(([, type]) => type === skip.type)?.[0];
    if (model && report.models[model]) report.models[model].skipped++;
  }
  const loadedNow = new Set(result.tags);
  for (const entry of options.index) {
    const counts = report.models[entry.model];
    if (!counts || skippedById.has(entry.id)) continue;
    if (loadedNow.has(entry.id)) counts.loaded++;
    else counts.unchanged++;
  }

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
      notes.add(`roundtrip.${expected.type}`, "lossy", `${expected.type} fields that read back differently from their source`, `${id}.${name}`);
    }
  }
  return report;
}
