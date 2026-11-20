import { expect, test } from "vitest";
import { suggestPath } from "./PageDialogs";
import type { PageSummary } from "../api";
import { PAGE_LIST_SIZE, byTree, depthOf, listWindow } from "./PageList";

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

test("SCALE-3: 40,000 pages list a page at a time, each row set in, without a pass over every page for each row", () => {
  const pages: PageSummary[] = [{ id: "answers", type: "basic", title: "Answers", path: "/answers", published: true, draft: false }];
  for (let n = 0; n < 40_000; n++) pages.push({ id: `a${n}`, type: n % 2 ? "answer" : "article", title: `Question ${n}`, path: `/answers/q-${String(n).padStart(5, "0")}`, published: true, draft: false });
  pages.sort((a, b) => byTree(a.path, b.path));
  const started = performance.now();
  const first = listWindow(pages, { search: "", type: "" }, 1);
  expect(performance.now() - started).toBeLessThan(1_000);
  expect(first).toMatchObject({ matching: 40_001, page: 1, last: Math.ceil(40_001 / PAGE_LIST_SIZE) });
  expect(first.rows).toHaveLength(PAGE_LIST_SIZE);
  expect(first.rows.slice(0, 2).map((row) => [row.page.path, row.depth])).toEqual([["/answers", 0], ["/answers/q-00000", 1]]);
  // A search or type narrows what is paged; a page past the end is the last one.
  expect(listWindow(pages, { search: "question 3999", type: "" }, 1).rows.map((row) => row.page.id)).toEqual(["a3999", ...Array.from({ length: 10 }, (_, n) => `a${39990 + n}`)]);
  expect(listWindow(pages, { search: "", type: "answer" }, 999)).toMatchObject({ matching: 20_000, page: 200, last: 200 });
});
