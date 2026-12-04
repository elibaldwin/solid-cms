import { expect, test } from "bun:test";
import config from "../../../cms.config";

test("ROUTE-3 and ROUTE-4: the search page and the topic listings are pages built into the site, with no page type for the editor to show", () => {
  expect([...config.codePages.values()].map((def) => [def.name, def.address, def.found])).toEqual([
    ["search", "/search", undefined],
    ["topic-listing", "/:category/index", "category"],
  ]);
  for (const gone of ["search-page", "category-index-page"]) {
    expect(config.pages.has(gone)).toBe(false);
    expect(config.types.has(gone)).toBe(false);
  }
  // Tag index pages stay a page type: they are a Builder model with content.
  expect(config.pages.has("tag-index-page")).toBe(true);
});
