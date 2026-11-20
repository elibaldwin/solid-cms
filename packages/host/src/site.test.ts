import { createTaggedCache } from "@cms/core/server";
import { expect, test } from "vitest";
import { PAGE_CACHE_BYTES, cachedPageBytes, type CachedPage } from "./site";

// ACCESS-3: the site's page cache, as createSite makes it, under a flood of distinct ?q= values.
test("ACCESS-3: many distinct ?q= values keep the page cache under its cap", () => {
  const cache = createTaggedCache<CachedPage>({ maxBytes: PAGE_CACHE_BYTES, sizeOf: cachedPageBytes });
  const page: CachedPage = { html: `<!doctype html><main>${"result ".repeat(4_000)}</main>`, deps: ["page-search", "type:post"] };
  for (let index = 0; index < 5_000; index++) cache.set(`/search?q=${index}`, page, page.deps);
  expect(cache.bytes).toBeLessThanOrEqual(PAGE_CACHE_BYTES);
  expect(cache.size).toBeLessThan(5_000);
  expect(cache.size).toBe(Math.floor(PAGE_CACHE_BYTES / cachedPageBytes(page)));
});
