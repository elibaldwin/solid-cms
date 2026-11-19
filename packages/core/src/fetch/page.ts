import type { Block } from "../content/blocks";
import { applyResolved, groupResolved, stripNulls, unwrapRich, type ResolvedRefs, type ResolvedRow } from "../content/resolve";
import type { Db } from "../db/types";
import type { CmsConfig } from "../schema/config";
import type { Stage } from "../storage/names";
import { extractRefs } from "../storage/refs";
import { planPageFetch, planRefResolve, type GlobalSelect } from "./plan";
import { applyQueryRows, queryTags, toQueryResult, type QueryRow } from "./queries";

export interface FetchedPage {
  id: string;
  type: string;
  stage: Stage;
  path: string;
  /** The page type's own fields, with references resolved. */
  fields: Record<string, unknown>;
  /** The block tree, with every reference prop replaced by its projected data. */
  blocks: Block[];
}

export interface PageResult<Globals = Record<string, unknown>> {
  page: FetchedPage | null;
  globals: Globals;
  /**
   * The page's dependency set: the id of every entry and asset that was read, and a tag for each query on the page
   * ("type:post", or "type:post:category=news" for a query filtered to one reference).
   */
  deps: string[];
}

interface RawPage extends FetchedPage {
  refs: ResolvedRow[];
  queries: QueryRow[];
}

function collectIds(value: unknown, into: Set<string>): void {
  if (Array.isArray(value)) for (const item of value) collectIds(item, into);
  else if (typeof value === "object" && value !== null) {
    const record = value as Record<string, unknown>;
    // A rich text document holds blocks and nodes with ids and types of their own. Its entries are in its references.
    if ("$rich" in record) return collectIds(record.refs, into);
    if (typeof record.id === "string" && typeof record.type === "string") into.add(record.id);
    for (const nested of Object.values(record)) collectIds(nested, into);
  }
}

export interface PageFetcher {
  /** One database round trip, whatever the page references or queries. `url` is the request's query string, for query props that read it. */
  fetchPage<Globals = Record<string, unknown>>(
    path: string,
    options?: { stage?: Stage; globals?: Record<string, GlobalSelect>; url?: Readonly<Record<string, string>> },
  ): Promise<PageResult<Globals>>;
  /**
   * Resolves the references in content that may not be saved yet, keyed by content path, and the results of its
   * blocks' query props (at "blocks/<block id>/<prop>", as a one-item list). One round trip.
   */
  resolveRefs(type: string, data: Record<string, unknown>, options?: { stage?: Stage; url?: Readonly<Record<string, string>> }): Promise<ResolvedRefs>;
}

export function createPageFetcher(config: CmsConfig, db: Db): PageFetcher {
  const plans = new Map<string, string>();
  const plan = (key: string, compile: () => string) => {
    let sql = plans.get(key);
    if (!sql) plans.set(key, (sql = compile()));
    return sql;
  };

  return {
    async fetchPage<Globals>(path: string, options: { stage?: Stage; globals?: Record<string, GlobalSelect>; url?: Readonly<Record<string, string>> } = {}) {
      const stage = options.stage ?? "published";
      const sql = plan(`page:${stage}:${JSON.stringify(options.globals ?? {})}`, () => planPageFetch(config, stage, options.globals));
      const url = options.url ?? {};
      // The URL is a parameter only of statements that have a query reading it.
      const { rows } = await db.query<{ page: RawPage | null; globals: Globals }>(sql, sql.includes("$2") ? [path, JSON.stringify(url)] : [path]);
      const raw = rows[0]?.page ?? null;
      const globals = stripNulls(rows[0]?.globals ?? {}) as Globals;
      const deps = new Set<string>();
      collectIds(globals, deps);
      // Dependencies are read before rich text is put together, while each reference is still there by itself.
      unwrapRich(config, globals);
      if (!raw) return { page: null, globals, deps: [...deps] };

      const data: Record<string, unknown> = { ...stripNulls(raw.fields), blocks: raw.blocks };
      // Read before references are resolved in place: a query tag names the stored id a query filters by.
      const tags = queryTags(config, raw.blocks, { url, page: { ...raw.fields, id: raw.id } });
      applyResolved(config, raw.type, data, groupResolved(raw.refs));
      deps.add(raw.id);
      collectIds(raw.refs, deps);
      applyQueryRows(config, data.blocks as Block[], raw.queries ?? []);
      collectIds(raw.queries, deps);
      for (const tag of tags) deps.add(tag);
      unwrapRich(config, data);
      const { blocks, ...fields } = data;
      return {
        page: { id: raw.id, type: raw.type, stage: raw.stage, path: raw.path, fields, blocks: blocks as Block[] },
        globals,
        deps: [...deps],
      };
    },

    async resolveRefs(type, data, options = {}) {
      const stage = options.stage ?? "draft";
      const refs = extractRefs(config, type, data).map((ref) => ({ site: ref.site, path: ref.path, position: ref.position, target_id: ref.target }));
      const sql = plan(`refs:${stage}`, () => planRefResolve(config, stage));
      const queried = sql.includes("$2");
      if (refs.length === 0 && !queried) return {};
      const { blocks, ...fields } = data;
      const params = queried ? [JSON.stringify(refs), JSON.stringify(blocks ?? []), JSON.stringify(options.url ?? {}), JSON.stringify(fields)] : [JSON.stringify(refs)];
      const { rows } = await db.query<{ refs: ResolvedRow[]; queries: QueryRow[] }>(sql, params);
      const resolved = unwrapRich(config, groupResolved(rows[0]?.refs ?? []));
      for (const row of rows[0]?.queries ?? []) resolved[`blocks/${row.block}/${row.prop}`] = [toQueryResult(row)];
      return resolved;
    },
  };
}
