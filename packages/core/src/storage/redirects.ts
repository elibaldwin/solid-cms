import type { Db } from "../db/types";
import type { CmsConfig } from "../schema/config";
import { REDIRECTS, quote, tableName } from "../schema/names";

/** Where pages used to be published. A row is written when a published page's path changes. */
export interface Redirects {
  /** The path of the published page that used to be at `path`, or null: nothing was there, or what was is no longer published. */
  resolve(path: string): Promise<string | null>;
  list(): Promise<{ path: string; target: string; to: string | null }[]>;
}

export function createRedirects(config: Pick<CmsConfig, "pages">, db: Db): Redirects {
  // A redirect names the page, so it leads to wherever that page is published now, however often it has moved.
  const lookups = [...config.pages.keys()].map((name) => `(select p.path from ${quote(tableName(name))} p where p.entry_id = r.target_id and p.stage = 'published')`);
  const to = lookups.length > 0 ? `coalesce(${lookups.join(", ")})` : "null";
  return {
    async resolve(path) {
      const { rows } = await db.query<{ to: string | null }>(`select ${to} as "to" from ${REDIRECTS} r where r.path = $1`, [path]);
      return rows[0]?.to ?? null;
    },
    async list() {
      const { rows } = await db.query<{ path: string; target: string; to: string | null }>(`select r.path, r.target_id as target, ${to} as "to" from ${REDIRECTS} r order by r.path`);
      return rows;
    },
  };
}
