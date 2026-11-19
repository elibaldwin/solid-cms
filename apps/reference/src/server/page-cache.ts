import { queryUrlParams } from "@cms/core";
import { createTaggedCache, type TaggedCache } from "@cms/core/server";
import config from "../../cms.config";

const read = queryUrlParams(config);
/** The part of a query string that decides what a page shows: the parameters its queries read. Everything else is ignored. */
export function queryParams(url: URL): Record<string, string> {
  const params: Record<string, string> = {};
  for (const name of read) {
    const value = url.searchParams.get(name);
    if (value !== null && value !== "" && value.length <= 64) params[name] = value;
  }
  return params;
}

export interface CachedPage {
  html: string;
  deps: string[];
}

// The host's own cache of rendered published pages, tagged with each page's dependency set.
// Held on globalThis so every copy of this module in a dev server shares it.
const holder = globalThis as { __cmsPageCache?: TaggedCache<CachedPage> };
export const pageCache: TaggedCache<CachedPage> = (holder.__cmsPageCache ??= createTaggedCache<CachedPage>());
