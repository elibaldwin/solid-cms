
/**
 * Cache-tag headers for a response built from a set of entries: `Cache-Tag` (comma-separated, as Cloudflare and
 * others read it) and `Surrogate-Key` (space-separated, as Fastly reads it). The host decides whether to send them.
 * Nothing here sets `Cache-Control`: how long to cache is the host's decision, not the CMS's. A response built from
 * more entries than fit in a CDN's header (16 KB, Cloudflare's and Fastly's limit) is tagged `all` instead, which a
 * purge of any entry purges too: a page listing thousands of others still answers, and is never served stale.
 */
export function cacheTagHeaders(deps: readonly string[], options: { prefix?: string } = {}): { "Cache-Tag": string; "Surrogate-Key": string } {
  const tags = [...new Set(deps)].sort().map((id) => `${options.prefix ?? ""}${id}`);
  const joined = tags.join(",");
  if (joined.length > CACHE_TAG_BYTES) return { "Cache-Tag": `${options.prefix ?? ""}all`, "Surrogate-Key": `${options.prefix ?? ""}all` };
  return { "Cache-Tag": joined, "Surrogate-Key": tags.join(" ") };
}

/** The longest cache-tag header sent. */
export const CACHE_TAG_BYTES = 16_000;

export interface TaggedCache<Value> {
  get(key: string): Value | undefined;
  /** Stores a value together with the ids of everything it was built from; with `seconds`, for no longer than that (FRESH-2). */
  set(key: string, value: Value, tags: readonly string[], seconds?: number): void;
  /** Drops every value built from any of these ids. Returns how many were dropped. */
  invalidate(tags: readonly string[]): number;
  readonly size: number;
}

/**
 * A small in-memory cache keyed by anything, purged by tag. Hosts with a CDN use the headers instead.
 * With `maxBytes`, it holds at most that much (by `sizeOf`, JSON's length by default), dropping what was used least
 * recently first (ACCESS-3): keys that come from a request, like a search's `?q=`, can't grow it without end.
 */
export function createTaggedCache<Value>(options: { maxBytes?: number; sizeOf?: (value: Value) => number; now?: () => number } = {}): TaggedCache<Value> & { readonly bytes: number } {
  const sizeOf = options.sizeOf ?? ((value: Value) => JSON.stringify(value)?.length ?? 0);
  const now = options.now ?? Date.now;
  // A Map keeps insertion order: a read moves its key to the end, so the first key is the least recently used.
  const values = new Map<string, { value: Value; tags: readonly string[]; bytes: number; until?: number }>();
  const keysByTag = new Map<string, Set<string>>();
  let bytes = 0;
  const drop = (key: string) => {
    const found = values.get(key);
    if (!found) return false;
    for (const tag of found.tags) {
      const keys = keysByTag.get(tag);
      keys?.delete(key);
      if (keys?.size === 0) keysByTag.delete(tag);
    }
    bytes -= found.bytes;
    return values.delete(key);
  };
  return {
    get(key) {
      const found = values.get(key);
      if (!found) return undefined;
      if (found.until !== undefined && now() >= found.until) {
        drop(key);
        return undefined;
      }
      values.delete(key);
      values.set(key, found);
      return found.value;
    },
    set(key, value, tags, seconds) {
      drop(key);
      const size = sizeOf(value);
      // Something larger than the whole cache isn't kept at all.
      if (options.maxBytes !== undefined && size > options.maxBytes) return;
      values.set(key, { value, tags, bytes: size, ...(seconds === undefined ? {} : { until: now() + seconds * 1000 }) });
      bytes += size;
      for (const tag of tags) {
        if (!keysByTag.has(tag)) keysByTag.set(tag, new Set());
        keysByTag.get(tag)!.add(key);
      }
      while (options.maxBytes !== undefined && bytes > options.maxBytes) drop(values.keys().next().value!);
    },
    invalidate(tags) {
      const keys = new Set(tags.flatMap((tag) => [...(keysByTag.get(tag) ?? [])]));
      for (const key of keys) drop(key);
      return keys.size;
    },
    get size() {
      return values.size;
    },
    get bytes() {
      return bytes;
    },
  };
}
