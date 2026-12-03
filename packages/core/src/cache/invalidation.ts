export interface InvalidationEvent {
  /** "delete" is the deletion of an entry that was published; "import" is a bulk load, which changes many. */
  reason: "publish" | "unpublish" | "delete" | "import";
  /** The entry that changed. Empty for an import: `tags` lists every entry it wrote or removed. */
  entry: string;
  /**
   * What may have changed (DEPS-1): the entry's own tag, its views that read what changed (`<id>~<view>`), the views of
   * what refers to it when it comes or goes, the lists it joins, leaves or changes in (DEPS-2: `l:<list>`, `l:<list>:<value>`), and
   * its type's globals (`g:<type>`).
   */
  tags: string[];
}

export type InvalidationListener = (event: InvalidationEvent) => void | Promise<void>;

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