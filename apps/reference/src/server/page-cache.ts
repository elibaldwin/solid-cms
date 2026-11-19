import { createTaggedCache, type TaggedCache } from "@cms/core/server";

export interface CachedPage {
  html: string;
  deps: string[];
}

// The host's own cache of rendered published pages, tagged with each page's dependency set.
// Held on globalThis so every copy of this module in a dev server shares it.
const holder = globalThis as { __cmsPageCache?: TaggedCache<CachedPage> };
export const pageCache: TaggedCache<CachedPage> = (holder.__cmsPageCache ??= createTaggedCache<CachedPage>());
