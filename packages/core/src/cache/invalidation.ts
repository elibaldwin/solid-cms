import type { Db } from "../db/types";
import { REFS } from "../schema/names";

export interface InvalidationEvent {
  /** "delete" is the deletion of an entry that was published; "import" is a bulk load, which changes many. */
  reason: "publish" | "unpublish" | "delete" | "import";
  /** The entry that changed. Empty for an import: `tags` lists every entry it wrote or removed. */
  entry: string;
  /**
   * What may have changed: the id of the entry and of everything that reaches it through references, and the query
   * tags the entry answers to ("type:post", "type:post:category=news"), so pages that list such entries are found too.
   */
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

/**
 * A listener that posts each event to a URL as JSON, its tags with `all`, the tag of a page that reads more entries than
 * its headers can name (`cacheTagHeaders`). Delivery failures are logged, never thrown.
 */
export function webhook(url: string, send: typeof fetch = fetch): InvalidationListener {
  return async (event) => {
    try {
      const body = JSON.stringify({ ...event, tags: [...event.tags, "all"] });
      const response = await send(url, { method: "POST", headers: { "content-type": "application/json" }, body });
      if (!response.ok) console.error(`Invalidation webhook ${url} answered ${response.status}.`);
    } catch (error) {
      console.error(`Invalidation webhook ${url} failed.`, error);
    }
  };
}
