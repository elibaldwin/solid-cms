import { expect, test } from "vitest";
import { suggestPath } from "./PageDialogs";
import { byTree, depthOf } from "./PageList";

test("PLAT-6: a new page's address comes from its title and its type's route", () => {
  expect(suggestPath("/*path", "Spring Sale 2026!")).toBe("/spring-sale-2026");
  expect(suggestPath("/blog/:slug", "Héllo, wörld")).toBe("/blog/hello-world");
  expect(suggestPath("/docs/:section/:page", "Getting started")).toBe("/docs/:section/getting-started");
  expect(suggestPath("/*path", "")).toBe("/");
  expect(suggestPath("/contact", "Anything")).toBe("/contact");
});

test("PLAT-6: pages are ordered and set in as the tree their addresses make", () => {
  const paths = ["/sale-copy", "/sale/terms", "/", "/sale", "/blog/hello", "/sale/terms/small-print", "/about"];
  const sorted = [...paths].sort(byTree);
  // A page comes right before the pages under it, even when another address starts with the same letters.
  expect(sorted).toEqual(["/", "/about", "/blog/hello", "/sale", "/sale/terms", "/sale/terms/small-print", "/sale-copy"]);
  const all = new Set(paths);
  // Depth counts the pages above that exist. "/blog" isn't a page, so its post isn't under anything.
  expect(sorted.map((path) => depthOf(path, all))).toEqual([0, 0, 0, 0, 1, 2, 0]);
});
