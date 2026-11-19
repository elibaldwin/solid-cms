import type { Block } from "../content/blocks";
import type { Db } from "../db/types";
import type { CmsConfig } from "../schema/config";
import type { Stage } from "../storage/names";
import { visitRefs } from "../storage/refs";
import { planPageFetch, type GlobalSelect } from "./plan";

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

interface RawPage extends Omit<FetchedPage, "fields" | "blocks"> {
  fields: Record<string, unknown>;
  blocks: Block[];
  refs: { path: string; position: number; data: unknown }[];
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
}

export function createPageFetcher(config: CmsConfig, db: Db): PageFetcher {
  const plans = new Map<string, string>();
  return {
    async fetchPage<Globals>(path: string, options: { stage?: Stage; globals?: Record<string, GlobalSelect> } = {}) {
      const stage = options.stage ?? "published";
      const key = `${stage}:${JSON.stringify(options.globals ?? {})}`;
      let sql = plans.get(key);
      if (!sql) plans.set(key, (sql = planPageFetch(config, stage, options.globals)));

      const { rows } = await db.query<{ page: RawPage | null; globals: Globals }>(sql, [path]);
      const raw = rows[0]?.page ?? null;
      const globals = (rows[0]?.globals ?? {}) as Globals;
      const deps = new Set<string>();
      collectIds(globals, deps);
      if (!raw) return { page: null, globals, deps: [...deps] };

      const resolved = new Map<string, unknown[]>();
      for (const ref of raw.refs) {
        const list = resolved.get(ref.path) ?? [];
        if (ref.data !== null) list.push(ref.data);
        resolved.set(ref.path, list);
      }
      const data: Record<string, unknown> = { ...raw.fields, blocks: raw.blocks };
      visitRefs(config, raw.type, data, ({ kind, path: at, value, replace }) => {
        const found = resolved.get(at) ?? [];
        if (kind === "refs") replace(found);
        else if (kind === "ref") replace(found[0] ?? null);
        else if ((value as { type?: string }).type === "internal") {
          const target = found[0] as { path?: string } | undefined;
          replace({ ...(value as object), href: target?.path ?? null });
        } else replace({ ...(value as object), href: (value as { url: string }).url });
      });

      deps.add(raw.id);
      collectIds(raw.refs, deps);
      const { blocks, ...fields } = data;
      return {
        page: { id: raw.id, type: raw.type, stage: raw.stage, path: raw.path, fields, blocks: blocks as Block[] },
        globals,
        deps: [...deps],
      };
    },
  };
}
