import { afterEach, expect, test } from "vitest";
import { followRedirect, ruledHref, setLinkRule, setRedirectLookup } from "./links";

afterEach(() => {
  setRedirectLookup(undefined);
  setLinkRule(undefined);
});

test("REDIR-7: a link to a redirected path is drawn to its end, with the link's query and anchor; other links are as given", () => {
  const ends = new Map([
    ["/old", "/new"],
    ["/filtered", "/list?kind=a"],
    ["/away", "https://example.org/page#top"],
  ]);
  setRedirectLookup((path) => ends.get(path));
  expect(followRedirect("/old")).toBe("/new");
  expect(followRedirect("/old/?week=2#map")).toBe("/new?week=2#map");
  expect(followRedirect("/filtered?page=3")).toBe("/list?kind=a&page=3");
  expect(followRedirect("/away#here")).toBe("https://example.org/page#top");
  expect(followRedirect("/other?x=1")).toBe("/other?x=1");
  expect(followRedirect("https://example.org/old")).toBe("https://example.org/old");
  expect(followRedirect("//old")).toBe("//old");
  // An app's link rule comes first, and its answer is followed.
  setLinkRule((href) => (href.startsWith("/tracked") ? undefined : href.replace(/\/$/, "")));
  expect(ruledHref("/old/")).toBe("/new");
  expect(ruledHref("/tracked")).toBeUndefined();
});

test("REDIR-7: with no lookup set, as in the browser and the editor, links are drawn as stored", () => {
  expect(followRedirect("/old?week=2")).toBe("/old?week=2");
  expect(ruledHref("/old")).toBe("/old");
});
