import { expect, test } from "bun:test";
import { ask, normal, propose, wantedPaths, type Answer } from "./redirects-find";

const answer = (path: string, status: number, chain: string[], end: Answer["end"]): Answer => ({ path, status, chain, end, at: "2026-11-25T00:00:00.000Z" });

test("REDIR-6: the paths to ask are LINK-4's list and the sweep's failing links, by path, without what redirects.csv has", () => {
  const report = { load: { links: { nowhere: [{ path: "/topics/economy/", links: 3 }, { path: "//articles/x", links: 1 }, { path: "/old", links: 2 }] } } };
  const sweep = { internalLinks: { notOk: [{ link: "/topics/economy?x=1", pages: 2 }, { link: "https://elsewhere.org/a", pages: 1 }] } };
  expect(wantedPaths(report, sweep, new Set(["/old"]))).toEqual([
    { path: "/topics/economy", links: 5 },
    { path: "/articles/x", links: 1 },
  ]);
  expect(normal("/a//b/?q#f")).toBe("/a/b");
});

test("REDIR-6: a path is asked for its headers only, and a redirect's chain is followed only while it stays on the site", async () => {
  const asked: string[] = [];
  const answers: Record<string, { status: number; location: string | null }> = {
    "https://usafacts.org/a": { status: 301, location: "/b/" },
    "https://usafacts.org/b/": { status: 308, location: "https://www.usafacts.org/c" },
    "https://www.usafacts.org/c": { status: 200, location: null },
    "https://usafacts.org/out": { status: 302, location: "https://newsletter.example.org/x" },
  };
  const fetcher = async (url: string) => {
    asked.push(url);
    return answers[url] ?? { status: 404, location: null };
  };
  expect((await ask("/a", fetcher)).end).toEqual({ path: "/c", status: 200 });
  expect((await ask("/out", fetcher)).end).toEqual({ elsewhere: "https://newsletter.example.org/x" });
  expect(asked).not.toContain("https://newsletter.example.org/x");
  expect((await ask("/gone", fetcher)).end).toEqual({ path: "/gone", status: 404 });
});

test("REDIR-6: only a redirect that ends at a page here is a line; the others are listed apart by what the live site answered", () => {
  const wanted = ["/to-page", "/to-elsewhere", "/to-missing", "/live", "/gone", "/broken"].map((path, index) => ({ path, links: index + 1 }));
  const answers = new Map([
    ["/to-page", answer("/to-page", 301, ["/answers/x/"], { path: "/answers/x/", status: 200 })],
    ["/to-elsewhere", answer("/to-elsewhere", 302, [], { elsewhere: "https://example.org/" })],
    ["/to-missing", answer("/to-missing", 301, ["/nowhere-here"], { path: "/nowhere-here", status: 200 })],
    ["/live", answer("/live", 200, [], { path: "/live", status: 200 })],
    ["/gone", answer("/gone", 404, [], { path: "/gone", status: 404 })],
    ["/broken", answer("/broken", 0, [], { error: "timed out" })],
  ]);
  const proposal = propose(wanted, answers, (path) => path === "/answers/x");
  expect(proposal.lines).toEqual([{ path: "/to-page", links: 1, to: "/answers/x" }]);
  expect(proposal.elsewhere.map((each) => each.path)).toEqual(["/to-elsewhere"]);
  expect(proposal.missingHere.map((each) => each.to)).toEqual(["/nowhere-here"]);
  expect(proposal.livePages.map((each) => each.path)).toEqual(["/live"]);
  expect(proposal.notFound).toEqual([{ path: "/gone", links: 5, status: 404 }]);
  expect(proposal.other).toEqual([{ path: "/broken", links: 6, why: "timed out" }]);
});

test("REDIR-6: the live site's own closing slash is no redirect: the path is served by it, or missing there too", () => {
  const wanted = [{ path: "/search", links: 5 }, { path: "/data-projects/x", links: 1 }];
  const answers = new Map([
    ["/search", answer("/search", 301, ["/search/"], { path: "/search/", status: 200 })],
    ["/data-projects/x", answer("/data-projects/x", 301, ["/data-projects/x/"], { path: "/data-projects/x/", status: 404 })],
  ]);
  const proposal = propose(wanted, answers, () => false);
  expect(proposal.livePages).toEqual([{ path: "/search", links: 5 }]);
  expect(proposal.notFound).toEqual([{ path: "/data-projects/x", links: 1, status: 404 }]);
  expect(proposal.missingHere).toEqual([]);
});
