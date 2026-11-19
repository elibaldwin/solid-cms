import type { Block } from "../content/blocks";
import { applyResolved, groupResolved, stripNulls, type ResolvedRefs, type ResolvedRow } from "../content/resolve";
import type { Db } from "../db/types";
import type { CmsConfig } from "../schema/config";
import type { Stage } from "../storage/names";
import { extractRefs } from "../storage/refs";
import { planPageFetch, planRefResolve, type GlobalSelect } from "./plan";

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
  /** Ids of every entry and asset that was read. This is the page's dependency set. */
  deps: string[];
}

interface RawPage extends FetchedPage {
  refs: ResolvedRow[];
}

function collectIds(value: unknown, into: Set<string>): void {
  if (Array.isArray(value)) for (const item of value) collectIds(item, into);
  else if (typeof value === "object" && value !== null) {
    const record = value as Record<string, unknown>;
    if (typeof record.id === "string" && typeof record.type === "string") into.add(record.id);
    for (const nested of Object.values(record)) collectIds(nested, into);
  }
}

export interface PageFetcher {
  /** One database round trip, whatever the page references. */
  fetchPage<Globals = Record<string, unknown>>(path: string, options?: { stage?: Stage; globals?: Record<string, GlobalSelect> }): Promise<PageResult<Globals>>;
  /** Resolves the references in content that may not be saved yet, keyed by content path. One round trip. */
  resolveRefs(type: string, data: Record<string, unknown>, options?: { stage?: Stage }): Promise<ResolvedRefs>;
}

export function createPageFetcher(config: CmsConfig, db: Db): PageFetcher {
  const plans = new Map<string, string>();
  const plan = (key: string, compile: () => string) => {
    let sql = plans.get(key);
    if (!sql) plans.set(key, (sql = compile()));
    return sql;
  };

  return {
    async fetchPage<Globals>(path: string, options: { stage?: Stage; globals?: Record<string, GlobalSelect> } = {}) {
      const stage = options.stage ?? "published";
      const sql = plan(`page:${stage}:${JSON.stringify(options.globals ?? {})}`, () => planPageFetch(config, stage, options.globals));
      const { rows } = await db.query<{ page: RawPage | null; globals: Globals }>(sql, [path]);
      const raw = rows[0]?.page ?? null;
      const globals = stripNulls(rows[0]?.globals ?? {}) as Globals;
      const deps = new Set<string>();
      collectIds(globals, deps);
      if (!raw) return { page: null, globals, deps: [...deps] };

      const data: Record<string, unknown> = { ...stripNulls(raw.fields), blocks: raw.blocks };
      applyResolved(config, raw.type, data, groupResolved(raw.refs));
      deps.add(raw.id);
      collectIds(raw.refs, deps);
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
      if (refs.length === 0) return {};
      const sql = plan(`refs:${stage}`, () => planRefResolve(config, stage));
      const { rows } = await db.query<{ refs: ResolvedRow[] }>(sql, [JSON.stringify(refs)]);
      return groupResolved(rows[0]?.refs ?? []);
    },
  };
}
