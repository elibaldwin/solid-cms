import type { Db } from "../db/types";
import { REFS } from "../storage/names";

export interface InvalidationEvent {
  reason: "publish" | "unpublish";
  /** The entry that changed. */
  entry: string;
  /** Ids of every entry whose published output may have changed: the entry and everything that reaches it through references. */
  tags: string[];
}

export type InvalidationListener = (event: InvalidationEvent) => void | Promise<void>;

/** The entry plus every entry that references it through published content, at any depth up to `maxDepth`. */
export async function affectedBy(db: Db, id: string, maxDepth: number): Promise<string[]> {
  const { rows } = await db.query<{ id: string }>(
    `with recursive up(id, depth) as (
       select $1::text, 0
       union
       select r.source_id, up.depth + 1 from ${REFS} r join up on r.target_id = up.id where r.stage = 'published' and up.depth < $2
     )
     select distinct id from up order by id`,
    [id, maxDepth],
  );
  return rows.map((row) => row.id);
}

/** A listener that posts each event to a URL as JSON. Delivery failures are logged, never thrown. */
export function webhook(url: string, send: typeof fetch = fetch): InvalidationListener {
  return async (event) => {
    try {
      const response = await send(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(event) });
      if (!response.ok) console.error(`Invalidation webhook ${url} answered ${response.status}.`);
    } catch (error) {
      console.error(`Invalidation webhook ${url} failed.`, error);
    }
  };
}
