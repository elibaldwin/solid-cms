/**
 * Cache-tag headers for a response built from a set of entries: `Cache-Tag` (comma-separated, as Cloudflare and
 * others read it) and `Surrogate-Key` (space-separated, as Fastly reads it). The host decides whether to send them.
 * Nothing here sets `Cache-Control`: how long to cache is the host's decision, not the CMS's.
 */
export function cacheTagHeaders(deps: readonly string[], options: { prefix?: string } = {}): { "Cache-Tag": string; "Surrogate-Key": string } {
  const tags = [...new Set(deps)].sort().map((id) => `${options.prefix ?? ""}${id}`);
  return { "Cache-Tag": tags.join(","), "Surrogate-Key": tags.join(" ") };
}

export interface TaggedCache<Value> {
  get(key: string): Value | undefined;
  /** Stores a value together with the ids of everything it was built from. */
  set(key: string, value: Value, tags: readonly string[]): void;
  /** Drops every value built from any of these ids. Returns how many were dropped. */
  invalidate(tags: readonly string[]): number;
  readonly size: number;
}

/** A small in-memory cache keyed by anything, purged by tag. Hosts with a CDN use the headers instead. */
export function createTaggedCache<Value>(): TaggedCache<Value> {
  const values = new Map<string, { value: Value; tags: readonly string[] }>();
  const keysByTag = new Map<string, Set<string>>();
  const drop = (key: string) => {
    for (const tag of values.get(key)?.tags ?? []) keysByTag.get(tag)?.delete(key);
    return values.delete(key);
  };
  return {
    get: (key) => values.get(key)?.value,
    set(key, value, tags) {
      drop(key);
      values.set(key, { value, tags });
      for (const tag of tags) {
        if (!keysByTag.has(tag)) keysByTag.set(tag, new Set());
        keysByTag.get(tag)!.add(key);
      }
    },
    invalidate(tags) {
      const keys = new Set(tags.flatMap((tag) => [...(keysByTag.get(tag) ?? [])]));
      for (const key of keys) drop(key);
      return keys.size;
    },
    get size() {
      return values.size;
    },
  };
}
