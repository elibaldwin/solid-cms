import type { ExportSource } from "./source";
import { ASSET_URL, BUILT_INS, INLINE_COLOR, REMOTE_IMAGE, isElement, isRecord, isReference, LOCALIZED, normalizePath, referencesIn, urlPathOf, type BuilderComponent, type BuilderEntry, type BuilderField, type BuilderModel } from "./builder";

/** One entry, as pass 1 knows it. */
export interface IndexEntry {
  id: string;
  model: string;
  path?: string;
  lastUpdated?: number;
  published?: boolean;
  /** The entries it refers to, once each (IMP-7, IMP-8). */
  refs?: string[];
  /** DRAFT-1: from the export's drafts, never published there. */
  draft?: true;
}

/** DRAFT-2: a draft that rewrites a published entry, by Builder's `_draftReplacesPublishedId`. */
export interface Rewrite {
  id: string;
  model: string;
  target: string;
  lastUpdated?: number;
  /** Its published entry isn't in the export: it is loaded as a draft of its own (DRAFT-1). */
  alone?: true;
}

const SAMPLES = 10;

/** A count, with up to ten ids that show it. */
export interface Tally {
  count: number;
  samples: string[];
}
const tally = (): Tally => ({ count: 0, samples: [] });
const note = (into: Tally, id: string, by = 1) => {
  into.count += by;
  if (into.samples.length < SAMPLES && !into.samples.includes(id)) into.samples.push(id);
};

/** What pass 1 learns about a reference field: how often it holds a reference, and to which models. */
export interface ReferenceField {
  references: number;
  targets: Record<string, number>;
}

export interface Analysis {
  export: { location: string; generatedAt?: string };
  models: Record<string, { id: string; kind: string; entries: number; fields: number }>;
  totals: { models: number; emptyModels: number; entries: number; pages: number; byKind: Record<string, number> };
  /** SEO-1: models with no entries whose fields are all an object's on other models: candidates for a field group. */
  fieldGroupCandidates?: { model: string; foundOn: string[] }[];
  /** Blocks of layouts (pages and component models), the tracking pixel left out of the per-layout figures. */
  blocks: { total: number; layouts: number; perPage: { median: number; p99: number; max: number }; maxDepth: number; trackingPixels: number };
  components: { registered: number; registeredUsed: number; uses: number; unregistered: Record<string, number>; builtIns: Record<string, number> };
  references: {
    stored: number;
    includingSnapshots: number;
    /** Stored references to entries the export doesn't have; `targets` counts the distinct missing entries. */
    dangling: Tally & { targets: number; byModel: Record<string, number> };
    cycles: { groups: number; largest: number; samples: string[][] };
    /** The most entries a chain of references passes through, counting a cycle's group as one step. */
    longestChain: number;
  };
  /** IMP-2: reference targets per field, inferred from what the fields hold. A block's props are keyed "@Component.prop". */
  referenceFields: Record<string, Record<string, ReferenceField>>;
  /** IMP-2: data keys the model's schema doesn't declare, with how many entries use each. */
  undeclared: Record<string, Record<string, number>>;
  /** What the undeclared keys hold, by kind ("string", "number", "array", …), for the fields the generator makes of them. */
  undeclaredKinds: Record<string, Record<string, Record<string, number>>>;
  /** The options of components the registry doesn't describe (built-ins and unregistered ones), by kind, keyed by component and option. */
  componentOptions: Record<string, Record<string, Record<string, number>>>;
  /** The uses of those components that have blocks inside them, by component: those get a children slot. */
  componentChildren: Record<string, number>;
  /** TEST-5: the options of registered components that their inputs don't declare, with how many uses give each a value. */
  undeclaredOptions: Record<string, Record<string, number>>;
  localizedValues: Tally;
  symbols: { entries: number; used: number; uses: number; inlineCopies: number; missing: Tally };
  assets: {
    referencedUrls: number;
    /** Distinct asset ids, which is what a library entry is. */
    referencedAssets: number;
    inManifest: number;
    notInManifest: Tally;
    downloaded: number;
    failed: { errors: number; notFound: number };
    files?: number;
    remoteImages: number;
    remoteImagesIncludingSnapshots: number;
    /** The hosts of the images on other hosts, with how many each has, for the generated config's allow-list (MEDIA-3). */
    remoteHosts: Record<string, number>;
  };
  richText: { inlineColors: { uses: number; usesIncludingSnapshots: number; distinct: number; values: Record<string, number> } };
  /** Paths more than one page has, once normalized, across every page model: by path, the pages' ids in order. */
  duplicatePaths: Record<string, string[]>;
  /**
   * OWN-3: for each registered component's inputs ("@Component.input") and the fields nested in lists and objects
   * ("model.field.sub", "@Component.input.sub"), how many uses there are and how many of them have a value.
   */
  presence: Record<string, { uses: number; set: number }>;
  /** DRAFT-1 to DRAFT-3: the drafts by model (rewrites among them), the rewrites, and the draft symbols published entries place. */
  drafts?: { entries: Record<string, number>; rewrites: Rewrite[]; placedSymbols: string[] };
}

/** A draft entry's file in the export. */
export const draftsFile = (model: string) => `drafts/${model}.ndjson.gz`;

/** A line of the export as an entry, without the copies symbols keep of their content, whose references aren't the entry's. */
export function parseEntry(line: string): BuilderEntry {
  return JSON.parse(line, function (this: Record<string, unknown>, key, value: unknown) {
    return key === "content" && typeof this.entry === "string" ? undefined : value;
  }) as BuilderEntry;
}

/** Whether a field has a value, as a save's "required" sees it: a localized value by its default. */
export function hasValue(value: unknown): boolean {
  if (isRecord(value) && value["@type"] === LOCALIZED) return hasValue(value.Default);
  return value !== undefined && value !== null && value !== "";
}

/** What a value is, in the terms a field kind is chosen by. */
export function valueKind(value: unknown): string {
  if (isRecord(value) && value["@type"] === LOCALIZED) return valueKind(value.Default);
  if (isReference(value)) return "reference";
  if (Array.isArray(value)) return value.length > 0 && value.every(isElement) ? "blocks" : value.length > 0 && value.every(isReference) ? "references" : "array";
  if (value === null) return "null";
  return isRecord(value) ? "object" : typeof value;
}

const percentile = (sorted: number[], q: number) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0;

/** Strongly connected groups of more than one entry, iteratively (the graph is too deep for recursion), and the longest chain through the rest. */
function cyclesAndChains(edges: Map<string, Set<string>>): { groups: string[][]; longest: number } {
  const index = new Map<string, number>();
  const low = new Map<string, number>();
  const onStack = new Set<string>();
  const stack: string[] = [];
  const component = new Map<string, number>();
  const groups: string[][] = [];
  let counter = 0;
  let componentCount = 0;
  for (const start of edges.keys()) {
    if (index.has(start)) continue;
    const work: { node: string; next: Iterator<string> }[] = [{ node: start, next: (edges.get(start) ?? new Set()).values() }];
    index.set(start, counter);
    low.set(start, counter++);
    stack.push(start);
    onStack.add(start);
    while (work.length > 0) {
      const top = work[work.length - 1]!;
      const step = top.next.next();
      if (!step.done) {
        const to = step.value;
        if (!index.has(to)) {
          index.set(to, counter);
          low.set(to, counter++);
          stack.push(to);
          onStack.add(to);
          work.push({ node: to, next: (edges.get(to) ?? new Set()).values() });
        } else if (onStack.has(to)) low.set(top.node, Math.min(low.get(top.node)!, index.get(to)!));
        continue;
      }
      work.pop();
      const parent = work[work.length - 1];
      if (parent) low.set(parent.node, Math.min(low.get(parent.node)!, low.get(top.node)!));
      if (low.get(top.node) === index.get(top.node)) {
        const members: string[] = [];
        let member: string;
        do {
          member = stack.pop()!;
          onStack.delete(member);
          component.set(member, componentCount);
          members.push(member);
        } while (member !== top.node);
        if (members.length > 1) groups.push(members.sort());
        componentCount++;
      }
    }
  }
  // Tarjan numbers components in reverse topological order, so each one's successors are already measured.
  const members = new Map<number, string[]>();
  for (const [node, id] of component) (members.get(id) ?? members.set(id, []).get(id)!).push(node);
  const depth = new Map<number, number>();
  for (let id = 0; id < componentCount; id++) {
    let deepest = 0;
    for (const node of members.get(id) ?? []) for (const to of edges.get(node) ?? []) if (component.get(to) !== id) deepest = Math.max(deepest, depth.get(component.get(to)!) ?? 0);
    depth.set(id, deepest + 1);
  }
  return { groups, longest: Math.max(0, ...depth.values()) };
}

export interface AnalyzeOptions {
  /** The component model whose entries are symbols (import.config.ts's `symbolModel`). Default "symbol". */
  symbolModel?: string;
  /** The optional archive with the asset files themselves. */
  assets?: ExportSource;
  onModel?: (model: string, entries: number) => void;
}

/** Pass 1: reads every entry once, line by line, and builds the index and the inventory. Nothing is written anywhere. */
export async function analyze(source: ExportSource, options: AnalyzeOptions = {}): Promise<{ analysis: Analysis; index: IndexEntry[] }> {
  const manifest = (await source.has("manifest.json")) ? (JSON.parse(await source.text("manifest.json")) as { generatedAt?: string; models?: { name: string; file: string }[] }) : {};
  const models = JSON.parse(await source.text("schema/models.json")) as BuilderModel[];
  const registry = (await source.has("schema/components-registry.json")) ? (JSON.parse(await source.text("schema/components-registry.json")) as BuilderComponent[]) : [];
  const registered = new Set(registry.map((component) => component.name));
  const inputsOf = new Map(registry.map((component) => [component.name, component.inputs ?? []]));
  const declaredOf = new Map(registry.map((component) => [component.name, new Set((component.inputs ?? []).map((input) => input.name))]));
  /** Counts, for each field, a use and, if it has one, a value; and the same for the fields nested in its items. */
  const countPresence = (fields: readonly BuilderField[], values: Record<string, unknown>, prefix: string) => {
    for (const field of fields) {
      const key = `${prefix}.${field.name}`;
      const value = values[field.name];
      const seen = (analysis.presence[key] ??= { uses: 0, set: 0 });
      seen.uses++;
      if (hasValue(value)) seen.set++;
      if (!field.subFields?.length) continue;
      for (const item of Array.isArray(value) ? value : [value]) if (isRecord(item)) countPresence(field.subFields, item, key);
    }
  };
  const files = new Set(await source.files());

  const analysis: Analysis = {
    export: { location: source.location, ...(manifest.generatedAt ? { generatedAt: manifest.generatedAt } : {}) },
    models: {},
    totals: { models: models.length, emptyModels: 0, entries: 0, pages: 0, byKind: {} },
    blocks: { total: 0, layouts: 0, perPage: { median: 0, p99: 0, max: 0 }, maxDepth: 0, trackingPixels: 0 },
    components: { registered: registered.size, registeredUsed: 0, uses: 0, unregistered: {}, builtIns: {} },
    references: { stored: 0, includingSnapshots: 0, dangling: { ...tally(), targets: 0, byModel: {} }, cycles: { groups: 0, largest: 0, samples: [] }, longestChain: 0 },
    referenceFields: {},
    undeclared: {},
    undeclaredKinds: {},
    componentOptions: {},
    componentChildren: {},
    undeclaredOptions: {},
    presence: {},
    localizedValues: tally(),
    symbols: { entries: 0, used: 0, uses: 0, inlineCopies: 0, missing: tally() },
    assets: { referencedUrls: 0, referencedAssets: 0, inManifest: 0, notInManifest: tally(), downloaded: 0, failed: { errors: 0, notFound: 0 }, remoteImages: 0, remoteImagesIncludingSnapshots: 0, remoteHosts: {} },
    richText: { inlineColors: { uses: 0, usesIncludingSnapshots: 0, distinct: 0, values: {} } },
    duplicatePaths: {},
  };
  const index: IndexEntry[] = [];
  const known = new Set<string>();
  const refs: { from: string; to: string; model: string }[] = [];
  const edges = new Map<string, Set<string>>();
  const usedRegistered = new Set<string>();
  const symbolUses: { from: string; symbol: string }[] = [];
  const assetUrls = new Map<string, { from: string; asset: string }>();
  const perPage: number[] = [];
  const paths = new Map<string, string[]>();

  for (const model of models) {
    const declared = new Set(model.fields.map((field) => field.name));
    const file = manifest.models?.find((each) => each.name === model.name)?.file ?? `content/${model.name}.ndjson.gz`;
    let entries = 0;
    const fields: Record<string, ReferenceField> = (analysis.referenceFields[model.name] = {});
    const undeclared: Record<string, number> = {};
    if (files.has(file)) {
      for await (const line of source.lines(file)) {
        const entry = JSON.parse(line) as BuilderEntry;
        entries++;
        const given = model.kind === "page" ? urlPathOf(entry) : undefined;
        const path = given === undefined ? undefined : normalizePath(given);
        index.push({ id: entry.id, model: model.name, ...(path !== undefined ? { path } : {}), ...(entry.lastUpdated !== undefined ? { lastUpdated: entry.lastUpdated } : {}), ...(entry.published === "published" ? { published: true } : {}) });
        known.add(entry.id);
        if (path !== undefined) (paths.get(path) ?? paths.set(path, []).get(path)!).push(entry.id);
        for (const [key, value] of Object.entries(entry.data ?? {})) {
          if (declared.has(key) || key === "blocks") continue;
          undeclared[key] = (undeclared[key] ?? 0) + 1;
          const kinds = ((analysis.undeclaredKinds[model.name] ??= {})[key] ??= {});
          const kind = valueKind(value);
          kinds[kind] = (kinds[kind] ?? 0) + 1;
        }

        let blocks = 0;
        const visit = (value: unknown, at: string, depth: number, snapshot: boolean): void => {
          if (typeof value === "string") {
            const found = [...value.matchAll(REMOTE_IMAGE)];
            const remote = found.length;
            analysis.assets.remoteImagesIncludingSnapshots += remote;
            const colors = value.includes("style") ? [...value.matchAll(INLINE_COLOR)].map((match) => match[1]!.trim().toLowerCase()) : [];
            analysis.richText.inlineColors.usesIncludingSnapshots += colors.length;
            if (snapshot) return;
            for (const match of value.matchAll(ASSET_URL)) assetUrls.set(match[0], { from: entry.id, asset: match[1]! });
            analysis.assets.remoteImages += remote;
            for (const match of found) {
              const host = /^https?:\/\/([^/:?#]+)/i.exec(match[0])?.[1]?.toLowerCase();
              if (host) analysis.assets.remoteHosts[host] = (analysis.assets.remoteHosts[host] ?? 0) + 1;
            }
            for (const color of colors) {
              analysis.richText.inlineColors.uses++;
              analysis.richText.inlineColors.values[color] = (analysis.richText.inlineColors.values[color] ?? 0) + 1;
            }
            return;
          }
          if (Array.isArray(value)) {
            for (const item of value) visit(item, at.endsWith("[]") || at === "" ? at : `${at}[]`, depth, snapshot);
            return;
          }
          if (!isRecord(value)) return;
          if (isReference(value)) {
            analysis.references.includingSnapshots++;
            if (!snapshot && typeof value.id === "string") {
              analysis.references.stored++;
              const target = typeof value.model === "string" ? value.model : "";
              refs.push({ from: entry.id, to: value.id, model: target });
              const field = (fields[at] ??= { references: 0, targets: {} });
              field.references++;
              field.targets[target] = (field.targets[target] ?? 0) + 1;
            }
            // What Builder copied into a reference is a stale snapshot: counted, never taken for the entry's own.
            visit(value.value, at, depth, true);
            visit(value.data, at, depth, true);
            return;
          }
          if (value["@type"] === LOCALIZED) {
            if (!snapshot) note(analysis.localizedValues, entry.id);
            visit(value.Default, at, depth, snapshot);
            return;
          }
          if (isElement(value)) {
            const name = value.component?.name;
            if (!snapshot) {
              if (!value.id?.startsWith("builder-pixel")) blocks++;
              analysis.blocks.maxDepth = Math.max(analysis.blocks.maxDepth, depth);
              if (value.id?.startsWith("builder-pixel")) analysis.blocks.trackingPixels++;
              if (name) {
                analysis.components.uses++;
                if (registered.has(name)) usedRegistered.add(name);
                else if (BUILT_INS.has(name)) analysis.components.builtIns[name] = (analysis.components.builtIns[name] ?? 0) + 1;
                else analysis.components.unregistered[name] = (analysis.components.unregistered[name] ?? 0) + 1;
              }
              if (name && registered.has(name)) {
                countPresence(inputsOf.get(name) ?? [], value.component?.options ?? {}, `@${name}`);
                for (const [option, inner] of Object.entries(value.component?.options ?? {})) {
                  if (declaredOf.get(name)!.has(option) || !hasValue(inner)) continue;
                  const counts = (analysis.undeclaredOptions[name] ??= {});
                  counts[option] = (counts[option] ?? 0) + 1;
                }
              }
              if (name && !registered.has(name)) {
                const options = (analysis.componentOptions[name] ??= {});
                for (const [option, inner] of Object.entries(value.component?.options ?? {})) {
                  const kind = valueKind(inner);
                  (options[option] ??= {})[kind] = (options[option]![kind] ?? 0) + 1;
                }
                if (Array.isArray(value.children) && value.children.length > 0) analysis.componentChildren[name] = (analysis.componentChildren[name] ?? 0) + 1;
              }
              if (name === "Symbol") {
                const symbol = value.component?.options?.symbol;
                if (isRecord(symbol)) {
                  if (typeof symbol.entry === "string") symbolUses.push({ from: entry.id, symbol: symbol.entry });
                  if (symbol.content !== undefined && symbol.content !== null) analysis.symbols.inlineCopies++;
                }
              }
            }
            const prefix = name ? `@${name}` : "@Box";
            for (const [option, inner] of Object.entries(value.component?.options ?? {})) {
              // A symbol's inline copy is another snapshot of what the symbol entry holds.
              if (name === "Symbol" && option === "symbol" && isRecord(inner)) {
                visit(inner.content, `${prefix}.symbol.content`, depth + 1, true);
                visit({ ...inner, content: undefined }, `${prefix}.symbol`, depth + 1, snapshot);
              } else visit(inner, `${prefix}.${option}`, depth + 1, snapshot);
            }
            for (const child of value.children ?? []) visit(child, prefix, depth + 1, snapshot);
            for (const key of ["linkUrl", "properties", "bindings"] as const) visit(value[key], `${prefix}.${key}`, depth, snapshot);
            return;
          }
          for (const [key, inner] of Object.entries(value)) visit(inner, at === "" ? key : at.startsWith("@") || at.includes(".") || at.endsWith("[]") ? `${at}.${key}` : `${at}.${key}`, depth, snapshot);
        };
        for (const [key, value] of Object.entries(entry.data ?? {})) visit(value, key === "blocks" ? "" : key, 1, false);
        // A model's own fields keep Builder's "required"; those nested in its lists and objects are counted (OWN-3). Its
        // own are counted too, so a JSON field whose every value is a reference can be one (SAFE-12).
        for (const field of model.fields) {
          if (!field.subFields?.length) {
            const seen = (analysis.presence[`${model.name}.${field.name}`] ??= { uses: 0, set: 0 });
            seen.uses++;
            if (hasValue(entry.data?.[field.name])) seen.set++;
            continue;
          }
          const value = entry.data?.[field.name];
          for (const item of Array.isArray(value) ? value : [value]) if (isRecord(item)) countPresence(field.subFields, item, `${model.name}.${field.name}`);
        }
        analysis.blocks.total += blocks + (Array.isArray(entry.data?.blocks) ? (entry.data.blocks as { id?: string }[]).filter((block) => block.id?.startsWith("builder-pixel")).length : 0);
        if (Array.isArray(entry.data?.blocks)) {
          perPage.push(blocks);
          analysis.blocks.layouts++;
        }
      }
    }
    analysis.models[model.name] = { id: model.id, kind: model.kind, entries, fields: model.fields.length };
    analysis.totals.entries += entries;
    analysis.totals.byKind[model.kind] = (analysis.totals.byKind[model.kind] ?? 0) + entries;
    if (model.kind === "page") analysis.totals.pages += entries;
    if (entries === 0) analysis.totals.emptyModels++;
    if (model.name === (options.symbolModel ?? "symbol")) analysis.symbols.entries = entries;
    for (const field of Object.keys(fields)) if (fields[field]!.references === 0) delete fields[field];
    if (Object.keys(fields).length === 0) delete analysis.referenceFields[model.name];
    if (Object.keys(undeclared).length > 0) analysis.undeclared[model.name] = undeclared;
    options.onModel?.(model.name, entries);
  }
  // DRAFT-1: the drafts join the index, their addresses and their references, so paths, merges and links see them. A
  // rewrite isn't an entry here: its references count as its published entry's.
  const draftCounts: Record<string, number> = {};
  const rewrites: Rewrite[] = [];
  const draftIds = new Set<string>();
  for (const model of models) {
    if (!files.has(draftsFile(model.name))) continue;
    for await (const line of source.lines(draftsFile(model.name))) {
      const entry = parseEntry(line) as BuilderEntry & { _draftReplacesPublishedId?: unknown };
      draftCounts[model.name] = (draftCounts[model.name] ?? 0) + 1;
      const named = typeof entry._draftReplacesPublishedId === "string" && entry._draftReplacesPublishedId !== "" ? entry._draftReplacesPublishedId : undefined;
      const target = named !== undefined && known.has(named) && !draftIds.has(named) ? named : undefined;
      const from = target ?? entry.id;
      if (named !== undefined) rewrites.push({ id: entry.id, model: model.name, target: named, ...(entry.lastUpdated !== undefined ? { lastUpdated: entry.lastUpdated } : {}), ...(target ? {} : { alone: true as const }) });
      if (!target) {
        const given = model.kind === "page" ? urlPathOf(entry) : undefined;
        const path = given === undefined ? undefined : normalizePath(given);
        index.push({ id: entry.id, model: model.name, ...(path !== undefined ? { path } : {}), ...(entry.lastUpdated !== undefined ? { lastUpdated: entry.lastUpdated } : {}), draft: true });
        known.add(entry.id);
        draftIds.add(entry.id);
        if (path !== undefined) (paths.get(path) ?? paths.set(path, []).get(path)!).push(entry.id);
      }
      for (const ref of referencesIn(entry.data ?? {})) if (typeof ref.id === "string" && ref.id !== entry.id) refs.push({ from, to: ref.id, model: typeof ref.model === "string" ? ref.model : "" });
    }
  }
  if (Object.keys(draftCounts).length > 0) {
    const symbolModel = options.symbolModel ?? "symbol";
    const placed = new Set(symbolUses.map((use) => use.symbol));
    analysis.drafts = { entries: draftCounts, rewrites, placedSymbols: index.filter((entry) => entry.draft && entry.model === symbolModel && placed.has(entry.id)).map((entry) => entry.id).sort() };
  }

  const candidates = fieldGroupCandidates(models, (name) => analysis.models[name]?.entries ?? 0);
  if (candidates.length > 0) analysis.fieldGroupCandidates = candidates;

  const missingTargets = new Set<string>();
  for (const ref of refs) {
    if (!known.has(ref.to)) {
      missingTargets.add(ref.to);
      note(analysis.references.dangling, ref.from);
      analysis.references.dangling.byModel[ref.model] = (analysis.references.dangling.byModel[ref.model] ?? 0) + 1;
      continue;
    }
    (edges.get(ref.from) ?? edges.set(ref.from, new Set()).get(ref.from)!).add(ref.to);
  }
  analysis.references.dangling.targets = missingTargets.size;
  for (const entry of index) {
    const to = edges.get(entry.id);
    if (to) entry.refs = [...to];
  }
  const { groups, longest } = cyclesAndChains(edges);
  analysis.references.cycles = { groups: groups.length, largest: Math.max(0, ...groups.map((group) => group.length)), samples: groups.slice(0, SAMPLES) };
  analysis.references.longestChain = longest;

  analysis.components.registeredUsed = usedRegistered.size;
  const symbolIds = new Set(index.filter((entry) => entry.model === (options.symbolModel ?? "symbol")).map((entry) => entry.id));
  analysis.symbols.uses = symbolUses.length;
  analysis.symbols.used = new Set(symbolUses.filter((use) => symbolIds.has(use.symbol)).map((use) => use.symbol)).size;
  for (const use of symbolUses) if (!symbolIds.has(use.symbol)) note(analysis.symbols.missing, use.from);

  const sorted = perPage.sort((a, b) => a - b);
  analysis.blocks.perPage = { median: percentile(sorted, 0.5), p99: percentile(sorted, 0.99), max: sorted.at(-1) ?? 0 };
  analysis.richText.inlineColors.distinct = Object.keys(analysis.richText.inlineColors.values).length;

  const downloads = (await source.has("assets/download-manifest.json"))
    ? (JSON.parse(await source.text("assets/download-manifest.json")) as Record<string, { status?: number | string }>)
    : {};
  analysis.assets.referencedUrls = assetUrls.size;
  analysis.assets.referencedAssets = new Set([...assetUrls.values()].map((use) => use.asset)).size;
  for (const [url, use] of assetUrls) {
    if (url in downloads) analysis.assets.inManifest++;
    else note(analysis.assets.notInManifest, use.from);
  }
  for (const download of Object.values(downloads)) {
    if (download.status === 200) analysis.assets.downloaded++;
    else if (download.status === 404) analysis.assets.failed.notFound++;
    else analysis.assets.failed.errors++;
  }
  if (options.assets) analysis.assets.files = (await options.assets.files()).filter((path) => path.startsWith("assets/files/")).length;

  for (const [path, ids] of [...paths].sort(([a], [b]) => (a < b ? -1 : 1))) if (ids.length > 1) analysis.duplicatePaths[path] = ids.toSorted();
  return { analysis, index };
}

/** SEO-1: the models with no entries whose fields are all an object's on another model, and where that object is. */
export function fieldGroupCandidates(models: readonly BuilderModel[], entries: (model: string) => number): { model: string; foundOn: string[] }[] {
  const objects = models.flatMap((model) => model.fields.filter((field) => field.type === "object" && field.subFields?.length).map((field) => ({ on: `${model.name}.${field.name}`, model: model.name, names: new Set(field.subFields!.map((sub) => sub.name)) })));
  return models
    .filter((model) => entries(model.name) === 0 && model.fields.length > 0)
    .map((model) => ({ model: model.name, foundOn: objects.filter((object) => object.model !== model.name && model.fields.every((field) => object.names.has(field.name))).map((object) => object.on) }))
    .filter((candidate) => candidate.foundOn.length > 0);
}
