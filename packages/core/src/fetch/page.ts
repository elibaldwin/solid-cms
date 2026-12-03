import { FRAGMENT_TYPE, type Block } from "../schema/blocks";
import { expandFragments, standaloneFragment, type FragmentContent, type FragmentParam, type ResolvedContent, type ResolvedFragment } from "../content/fragments";
import { applyResolved, groupResolved, stripNulls, unwrapRich, type ResolvedRefs, type ResolvedRow } from "../content/resolve";
import type { Db } from "../db/types";
import { regionsOf, type CmsConfig } from "../schema/config";
import type { Stage } from "../schema/names";
import { extractExternal, extractRefs } from "../content/refs";
import { externalSlots, resolveExternal, type ExternalSources } from "./external";
import { planContentUses, planPageFetch, planPageUses, planRefResolve, type GlobalSelect, type PageUses } from "./plan";
import { applyQueryRows, openQueryResult, urlParamsGiven, type QueryRow } from "./queries";
import { PAGE_BLOCK, querySites } from "../schema/queries";
import { listTags, tighter } from "../cache/lists";
import { collectViews, globalTag, stripViews } from "../cache/deps";
import { isQuery, type QueryList } from "../schema/fields";
import { codePageFor, type CodePageHead } from "../schema/code-pages";

export interface FetchedPage {
  id: string;
  type: string;
  stage: Stage;
  path: string;
  /** The page type's own fields, with references resolved. */
  fields: Record<string, unknown>;
  /** The block tree, with every reference prop replaced by its projected data. */
  blocks: Block[];
  /** The results of the page type's own queries, by name (NEEDS-2). */
  queries?: Record<string, QueryList<unknown>>;
  /** A code page's head (ROUTE-1). A code page has no id and no blocks. */
  head?: CodePageHead;
  /** When the entry was made, last saved and first published, as ISO dates. A code page has none. */
  createdAt?: string;
  updatedAt?: string;
  publishedAt?: string;
}

export interface PageResult<Globals = Record<string, unknown>> {
  page: FetchedPage | null;
  globals: Globals;
  /**
   * The page's dependency set: the id of each entry read whole, a view (`<id>~<view>`) of each one read through a
   * reference, one tag per list on the page (`l:<list>`, or `l:<list>:<value>` for one filtered by a value), and `g:<type>`
   * for each of its globals' types.
   */
  deps: string[];
  /**
   * The block trees of the fragments a global or one of the page's own fields points at (a site's header and footer),
   * by fragment id, ready to render. Fragments placed among the page's blocks are already in `page.blocks`.
   */
  fragments: Record<string, Block[]>;
  /**
   * The published blocks of the layout's regions this page draws (LAYOUT-3), by region name, ready to render. A region
   * whose fragment has no published blocks is an empty list. Without a page (a 404), every region.
   */
  regions: Record<string, Block[]>;
  /** In seconds, the smallest tolerance of the lists it draws that may be stale (FRESH-2): it is kept no longer than that. */
  tolerance?: number;
}

interface RawPage extends FetchedPage {
  refs: ResolvedRow[];
}

interface RawFragment {
  id: string;
  name: string;
  stage: Stage;
  blocks: Block[];
  params: FragmentParam[];
  standalone: boolean;
  refs: ResolvedRow[];
}

export interface PageFetcher {
  /**
   * Two database round trips, whatever the page references, nests or queries (READ-1): the first finds what the page
   * holds, the second reads it with a statement that names only that. `url` is the request's query string, for query
   * props that read it.
   */
  fetchPage<Globals = Record<string, unknown>>(
    path: string,
    options?: { stage?: Stage; globals?: Record<string, GlobalSelect>; url?: Readonly<Record<string, string>> },
  ): Promise<PageResult<Globals>>;
  /**
   * Resolves the references in content that may not be saved yet, keyed by content path, and the results of its
   * blocks' query props (at "blocks/<block id>/<prop>", as a one-item list). One round trip.
   */
  resolveRefs(type: string, data: Record<string, unknown>, options?: { stage?: Stage; url?: Readonly<Record<string, string>>; id?: string }): Promise<ResolvedRefs>;
  /**
   * The same, with the fragments the content uses: each as saved, with its own references resolved by path. The query
   * props of blocks inside fragments are in `resolved` under the id the block has in the expanded tree. One round trip.
   */
  resolveContent(type: string, data: Record<string, unknown>, options?: { stage?: Stage; url?: Readonly<Record<string, string>>; id?: string }): Promise<ResolvedContent>;
}

export interface PageFetcherOptions {
  /** How many statements compiled for what pages hold are kept, the least recently read going first (READ-1). */
  statements?: number;
  /**
   * How many of those keep their plan on the database's connections: the first ones read a second time, from then on.
   * The rest are planned on every read. A kept plan of a large page's statement holds megabytes on each connection that
   * ran it and isn't given back, so there are never more than this.
   */
  plans?: number;
  /** Reads each page with the one statement that names everything in the config, as before READ-1: for comparing the two. */
  whole?: boolean;
}

export function createPageFetcher(config: CmsConfig, db: Db, sources: ExternalSources = {}, settings: PageFetcherOptions = {}): PageFetcher & { readonly kept: number } {
  const plans = new Map<string, string>();
  const plan = (key: string, compile: () => string) => {
    let sql = plans.get(key);
    if (!sql) plans.set(key, (sql = compile()));
    return sql;
  };
  // READ-1: the statements for what pages hold, in a store with a fixed limit, the most recently read last.
  const limit = Math.max(1, settings.statements ?? 200);
  const plansLimit = Math.min(limit, settings.plans ?? 8);
  const kept = new Map<string, { sql: string; reads: number; planned: boolean }>();
  let planned = 0;
  const keep = (key: string, compile: () => string) => {
    const entry = kept.get(key) ?? { sql: compile(), reads: 0, planned: false };
    kept.delete(key);
    kept.set(key, entry);
    entry.reads++;
    if (!entry.planned && entry.reads >= 2 && planned < plansLimit) {
      entry.planned = true;
      planned++;
    }
    // The least recently read goes first, but never one whose plan the connections keep.
    if (kept.size > limit) {
      for (const [name, each] of kept) {
        if (each.planned) continue;
        kept.delete(name);
        break;
      }
    }
    return entry;
  };
  const queried = new Set(querySites(config).map((site) => site.component));

  /** The page statement for a read: the one that names everything, or the one for what the page at the address holds. */
  async function statementFor(path: string, stage: Stage, globals: Record<string, GlobalSelect> | undefined, code: ReturnType<typeof codePageFor>): Promise<{ sql: string; kept: boolean }> {
    const named = JSON.stringify(globals ?? {});
    if (settings.whole) return { sql: plan(`page:${stage}:${named}`, () => planPageFetch(config, stage, globals)), kept: true };
    const find = plan(`uses:${stage}:${named}`, () => planPageUses(config, stage, globals));
    const { rows } = await db.query<{ type: string | null; sites: string[]; components: string[] }>(find, find.includes("$2") ? [path, code ? JSON.stringify({ type: code.def.name }) : null] : [path], { generic: true });
    const uses: PageUses = { page: rows[0]?.type ?? undefined, sites: new Set(rows[0]?.sites), components: new Set(rows[0]?.components.filter((name) => queried.has(name))) };
    const key = [stage, named, uses.page ?? "", [...uses.sites].sort().join(","), [...uses.components].sort().join(",")].join("|");
    const entry = keep(key, () => planPageFetch(config, stage, globals, uses));
    return { sql: entry.sql, kept: entry.planned };
  }

  /** The external ids in content as stored, with the content path each is at. */
  const externals = (type: string, data: Record<string, unknown>) =>
    extractExternal(config, type, JSON.parse(JSON.stringify(data)) as Record<string, unknown>).map(({ path, source, id }) => ({ path, slot: { source, id } }));

  async function read<Globals>(path: string, options: { stage?: Stage; globals?: Record<string, GlobalSelect>; url?: Readonly<Record<string, string>> }, code: ReturnType<typeof codePageFor>): Promise<PageResult<Globals>> {
    const stage = options.stage ?? "published";
    const { sql, kept: generic } = await statementFor(path, stage, options.globals, code);
    const url = options.url ?? {};
    // The URL is a parameter only of statements that have a query reading it.
    const given = sql.includes("$3") ? [path, JSON.stringify(url), code ? JSON.stringify({ type: code.def.name, fields: code.fields }) : null] : sql.includes("$2") ? [path, JSON.stringify(url)] : [path];
    // The one statement for every page keeps its plan, as do the first few of those for what a page holds that are read
    // twice; the rest are planned on every read (READ-1).
    const { rows } = await db.query<{ page: RawPage | null; globals: Globals; queries: QueryRow[]; fragments: Record<string, RawFragment> }>(sql, given, generic ? { generic: true } : { unprepared: true });
    const raw = rows[0]?.page ?? null;
    const globals = stripNulls(rows[0]?.globals ?? {}) as Globals;
    const deps = new Set<string>();
    collectViews(globals, deps, true);
    // Which entry a global picks can change without the one it picked changing: a page depends on the type too.
    for (const global of Object.values(options.globals ?? {})) deps.add(globalTag(global.type));
    // Dependencies are read before rich text is put together, while each reference is still there by itself.
    unwrapRich(config, globals);

    // Each fragment's own references first; then it can be put wherever it is used.
    const found = Object.values(rows[0]?.fragments ?? {});
    const fragments: Record<string, FragmentContent> = {};
    for (const fragment of found) {
      const data: Record<string, unknown> = { blocks: fragment.blocks };
      deps.add(fragment.id);
      collectViews(fragment.refs, deps);
      applyResolved(config, FRAGMENT_TYPE, data, groupResolved(fragment.refs));
      fragments[fragment.id] = { id: fragment.id, name: fragment.name, blocks: data.blocks as Block[], params: fragment.params ?? [] };
    }
    const standalone: Record<string, Block[]> = {};
    for (const fragment of found) if (fragment.standalone) standalone[fragment.id] = standaloneFragment(fragments, fragment.id);

    const data: Record<string, unknown> = raw ? { ...stripNulls(raw.fields), blocks: raw.blocks } : { blocks: [] };
    if (raw && !code) {
      deps.add(raw.id);
      collectViews(raw.refs, deps);
      applyResolved(config, raw.type, data, groupResolved(raw.refs));
      data.blocks = expandFragments(data.blocks as Block[], fragments);
    }
    // Queries are answered by the id a block has once fragments are filled in, so they are placed after that.
    const queries = rows[0]?.queries ?? [];
    // A list is its own tag (DEPS-2), not its entries'.
    stripViews(queries);
    // The page type's own queries: one result each, for the page and for the blocks that read them.
    const pageQueries = Object.fromEntries(
      queries
        .filter((row) => row.block === PAGE_BLOCK)
        .map((row) => {
          const field = raw ? (config.pages.get(raw.type) ?? config.codePages.get(raw.type))?.queries?.[row.prop] : undefined;
          return [row.prop, openQueryResult(config, row, field && isQuery(field) ? urlParamsGiven(field.query, url) : {})];
        }),
    );
    const trees = [data.blocks as Block[], ...Object.values(standalone)];
    let tolerance: number | undefined;
    const listed = (found: ReturnType<typeof listTags>) => {
      for (const tag of found.tags) deps.add(tag);
      tolerance = tighter(tolerance, found.tolerance);
    };
    for (const tree of trees) {
      listed(listTags(config, tree, { url, page: raw ? { ...raw.fields, id: raw.id } : {} }));
      applyQueryRows(config, tree, queries, url, pageQueries);
    }
    if (raw) listed(listTags(config, [], { url, page: { ...raw.fields, id: raw.id } }, raw.type));
    const tolerant = tolerance === undefined ? {} : { tolerance };
    unwrapRich(config, data);
    unwrapRich(config, standalone);
    // Ids in other systems, everywhere in what was read: one call per source, after the one database round trip.
    const slots = externalSlots(config, globals, []);
    externalSlots(config, standalone, slots);
    if (raw) externalSlots(config, data, slots, config.types.get(raw.type)?.fields);
    for (const tag of await resolveExternal(sources, slots)) deps.add(tag);
    const drawn = regionsOf(config, raw?.type);
    // A region's first publish has to reach pages cached while it had none.
    for (const region of drawn) deps.add(region.fragment);
    const regions = Object.fromEntries(drawn.map((region) => [region.name, standalone[region.fragment] ?? []]));
    if (!raw) return { page: null, globals, deps: [...deps], fragments: standalone, regions, ...tolerant };
    const { blocks, ...fields } = data;
    const queried = Object.keys(pageQueries).length > 0 ? { queries: pageQueries } : {};
    if (code) return { page: { id: "", type: raw.type, stage: raw.stage, path: raw.path, fields, blocks: [], ...queried, head: code.def.head({ fields, queries: pageQueries }) }, globals, deps: [...deps], fragments: standalone, regions, ...tolerant };
    const dates = Object.fromEntries((["createdAt", "updatedAt", "publishedAt"] as const).flatMap((name) => (typeof raw[name] === "string" ? [[name, new Date(raw[name]).toISOString()]] : [])));
    return {
      page: { id: raw.id, type: raw.type, stage: raw.stage, path: raw.path, fields, blocks: blocks as Block[], ...queried, ...dates },
      globals,
      deps: [...deps],
      fragments: standalone,
      regions,
      ...tolerant,
    };
  }

  return {
    get kept() {
      return kept.size;
    },
    async fetchPage<Globals>(path: string, options: { stage?: Stage; globals?: Record<string, GlobalSelect>; url?: Readonly<Record<string, string>> } = {}) {
      const code = codePageFor(config.codePages, path);
      const result = await read<Globals>(path, options, code);
      // A code page whose `found` finds nothing leaves the address to an entry (ROUTE-2), which then changes with it too.
      if (!code?.def.found || (result.page?.queries?.[code.def.found]?.items.length ?? 0) > 0) return result;
      const entry = await read<Globals>(path, options, undefined);
      const tolerance = tighter(entry.tolerance, result.tolerance);
      return { ...entry, deps: [...new Set([...entry.deps, ...result.deps])], ...(tolerance === undefined ? {} : { tolerance }) };
    },

    async resolveContent(type, data, options = {}) {
      const refs = extractRefs(config, type, data).map((ref) => ({ site: ref.site, path: ref.path, position: ref.position, target_id: ref.target }));
      const own = externals(type, data);
      if (refs.length === 0 && queried.size === 0 && own.length === 0) return { resolved: {}, fragments: {} };
      const { blocks, ...fields } = data;
      // READ-1: what the content and the fragments it uses hold first, then a statement that names only that.
      let sql: string;
      let generic = true;
      if (settings.whole) sql = plan("refs", () => planRefResolve(config));
      else {
        const find = plan("content-uses", () => planContentUses(config));
        const { rows } = await db.query<{ sites: string[]; components: string[] }>(find, [JSON.stringify(refs), JSON.stringify(blocks ?? [])], { generic: true });
        const uses: PageUses = { page: type, sites: new Set(rows[0]?.sites), components: new Set(rows[0]?.components.filter((name) => queried.has(name))) };
        const entry = keep(["refs", type, [...uses.sites].sort().join(","), [...uses.components].sort().join(",")].join("|"), () => planRefResolve(config, uses));
        sql = entry.sql;
        generic = entry.planned;
      }
      const params = sql.includes("$2") ? [JSON.stringify(refs), JSON.stringify(blocks ?? []), JSON.stringify(options.url ?? {}), JSON.stringify({ ...fields, ...(options.id ? { id: options.id } : {}), $type: type })] : [JSON.stringify(refs)];
      const { rows } = await db.query<{ refs: ResolvedRow[]; queries: QueryRow[]; fragments: Record<string, RawFragment> }>(sql, params, generic ? { generic: true } : { unprepared: true });
      const resolved = unwrapRich(config, groupResolved(rows[0]?.refs ?? []));
      // Opened as the published page opens them: a query's rows reach the preview as they reach the page (SAME-1).
      for (const row of rows[0]?.queries ?? []) resolved[`blocks/${row.block}/${row.prop}`] = [openQueryResult(config, row)];
      const fragments: Record<string, ResolvedFragment> = {};
      for (const fragment of Object.values(rows[0]?.fragments ?? {})) {
        fragments[fragment.id] = { id: fragment.id, name: fragment.name, stage: fragment.stage, blocks: fragment.blocks, params: fragment.params ?? [], resolved: unwrapRich(config, groupResolved(fragment.refs)) };
      }
      // The content's own external ids are answered by path, as references are; those in what was read (a projected
      // entry, a fragment's blocks) in place. One call per source for all of them.
      const slots = own.map(({ path, slot }) => ({ ...slot, set: (value: unknown) => void (resolved[path] = [value]) }));
      externalSlots(config, Object.values(resolved), slots);
      for (const fragment of Object.values(fragments)) {
        for (const { path, slot } of externals(FRAGMENT_TYPE, { blocks: fragment.blocks, params: fragment.params })) slots.push({ ...slot, set: (value: unknown) => void (fragment.resolved[path] = [value]) });
        externalSlots(config, Object.values(fragment.resolved), slots);
      }
      await resolveExternal(sources, slots);
      return { resolved, fragments };
    },

    async resolveRefs(type, data, options = {}) {
      return (await this.resolveContent(type, data, options)).resolved;
    },
  };
}
