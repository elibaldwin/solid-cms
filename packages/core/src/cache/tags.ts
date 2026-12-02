import { walkBlocks, type Block } from "../schema/blocks";
import type { CmsConfig } from "../schema/config";
import { isQuery, isRef, type AnyField, type QuerySource } from "../schema/fields";
import { comparisons, fieldConditions, isSource } from "../schema/where";
import { pageComponent, type QuerySite, querySites, queryTypes } from "../schema/queries";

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
  /** Stores a value together with the ids of everything it was built from. */
  set(key: string, value: Value, tags: readonly string[]): void;
  /** Drops every value built from any of these ids. Returns how many were dropped. */
  invalidate(tags: readonly string[]): number;
  readonly size: number;
}

/**
 * A small in-memory cache keyed by anything, purged by tag. Hosts with a CDN use the headers instead.
 * With `maxBytes`, it holds at most that much (by `sizeOf`, JSON's length by default), dropping what was used least
 * recently first (ACCESS-3): keys that come from a request, like a search's `?q=`, can't grow it without end.
 */
export function createTaggedCache<Value>(options: { maxBytes?: number; sizeOf?: (value: Value) => number } = {}): TaggedCache<Value> & { readonly bytes: number } {
  const sizeOf = options.sizeOf ?? ((value: Value) => JSON.stringify(value)?.length ?? 0);
  // A Map keeps insertion order: a read moves its key to the end, so the first key is the least recently used.
  const values = new Map<string, { value: Value; tags: readonly string[]; bytes: number }>();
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
      values.delete(key);
      values.set(key, found);
      return found.value;
    },
    set(key, value, tags) {
      drop(key);
      const size = sizeOf(value);
      // Something larger than the whole cache isn't kept at all.
      if (options.maxBytes !== undefined && size > options.maxBytes) return;
      values.set(key, { value, tags, bytes: size });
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

const TYPE_TAG = "type:";

/**
 * The cache tag a query's result depends on. A query that filters on one entry of a reference field depends only on
 * entries with that reference ("type:article:section=news"); any other query depends on every entry of the type.
 */
function tagOf(site: QuerySite, type: string, target: Record<string, AnyField>, read: (source: QuerySource) => unknown): string {
  for (const [name, condition] of fieldConditions(site.query.where)) {
    const field = target[name];
    if (!field || !isRef(field)) continue;
    for (const [operator, value] of comparisons(condition)) {
      if (operator !== "eq" && operator !== "has") continue;
      const stored = isSource(value) ? read(value) : value;
      // A prop that has been resolved already holds the entry, not its id.
      const given = typeof stored === "object" && stored !== null ? (stored as { id?: unknown }).id : stored;
      if (typeof given === "string" && given !== "") return `${TYPE_TAG}${type}:${name}=${given}`;
    }
  }
  return `${TYPE_TAG}${type}`;
}

/** The tags of every query on a page. They join the page's dependency set, so a new matching entry invalidates it (CACHE-1). */
export function queryTags(config: Pick<CmsConfig, "types" | "components"> & Partial<Pick<CmsConfig, "pages" | "codePages">>, blocks: readonly Block[], context: { url: Readonly<Record<string, string>>; page: Readonly<Record<string, unknown>> }, pageType?: string): string[] {
  const tags = new Set<string>();
  const add = (site: QuerySite, read: (source: QuerySource) => unknown) => {
    for (const type of site.query.targets) tags.add(tagOf(site, type, config.types.get(type)?.fields ?? {}, read));
    // What the query reads through references changes its result too.
    for (const type of queryTypes(config, site.query)) if (!site.query.targets.includes(type)) tags.add(`${TYPE_TAG}${type}`);
  };
  for (const block of walkBlocks(blocks)) {
    const def = config.components.get(block.type);
    for (const [prop, field] of Object.entries(def?.props ?? {})) {
      if (!isQuery(field)) continue;
      add({ component: block.type, prop, query: field.query }, (source) => ("prop" in source ? (block.props[source.prop] ?? def?.props[source.prop]?.options.default) : "url" in source ? context.url[source.url] : context.page[source.page]));
    }
  }
  const page = pageType ? (config.pages?.get(pageType) ?? config.codePages?.get(pageType)) : undefined;
  for (const [name, field] of Object.entries(page?.queries ?? {})) {
    if (isQuery(field)) add({ component: pageComponent(pageType!), prop: name, query: field.query }, (source) => ("page" in source ? context.page[source.page] : "url" in source ? context.url[source.url] : undefined));
  }
  return [...tags];
}

/** The tags an entry answers to, if any component queries its type: the type, and the type with each entry it references. */
export function entryTags(config: Pick<CmsConfig, "types" | "components">, type: string, data: Record<string, unknown> | undefined): string[] {
  if (!querySites(config).some((site) => queryTypes(config, site.query).includes(type))) return [];
  const tags = [`${TYPE_TAG}${type}`];
  for (const [name, field] of Object.entries(config.types.get(type)?.fields ?? {})) {
    if (!isRef(field)) continue;
    const value = data?.[name];
    for (const target of Array.isArray(value) ? value : [value]) if (typeof target === "string" && target !== "") tags.push(`${TYPE_TAG}${type}:${name}=${target}`);
  }
  return tags;
}
