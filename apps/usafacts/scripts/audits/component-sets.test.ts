import { expect, test } from "bun:test";
import type { Block } from "@cms/core";
import { componentsOf, fragmentsPlaced, groupBySet, hostsInHtml, propStrings } from "./component-sets";

// The sweep's sets (COVER-4) and its list of hosts in stored HTML (QUIET-2), on invented blocks.
let n = 0;
const block = (type: string, props: Record<string, unknown> = {}, slots?: Record<string, Block[]>): Block => ({ id: `b${++n}`, type, props, ...(slots ? { slots } : {}) });

test("a page's set holds every block type in its tree, slots and placed fragments included", () => {
  const fragments = new Map<string, Block[]>([
    ["f-cta", [block("Box", {}, { children: [block("Button")] }), block("Fragment", { fragment: "f-note" })]],
    ["f-note", [block("Callout"), block("Fragment", { fragment: "f-cta" })]],
  ]);
  const page = [block("Hero"), block("Columns", {}, { left: [block("RichText")], right: [block("Fragment", { fragment: "f-cta" })] }), block("Fragment", { fragment: "f-missing" })];
  expect([...componentsOf(page, fragments)].sort()).toEqual(["Box", "Button", "Callout", "Columns", "Fragment", "Hero", "RichText"]);
  expect([...fragmentsPlaced(page, fragments)].sort()).toEqual(["f-cta", "f-missing", "f-note"]);
  // A type named only in a prop is not a block.
  expect(componentsOf([block("Chart", { body: { type: "doc", content: [{ type: "paragraph" }] } })], new Map())).toEqual(new Set(["Chart"]));
});

test("pages group by type and set, the commonest set first, each represented by its first path", () => {
  const groups = groupBySet([
    { type: "story", path: "/b", components: new Set(["Hero", "Text"]) },
    { type: "story", path: "/a", components: new Set(["Text", "Hero"]) },
    { type: "story", path: "/c", components: new Set(["Text"]) },
    { type: "guide", path: "/g", components: new Set(["Text"]) },
    { type: "story", path: "/d", components: new Set(["Hero", "Text"]) },
  ]);
  expect(groups).toEqual([
    { type: "guide", components: ["Text"], pages: 1, path: "/g" },
    { type: "story", components: ["Hero", "Text"], pages: 3, path: "/a" },
    { type: "story", components: ["Text"], pages: 1, path: "/c" },
  ]);
});

test("stored HTML names the hosts of its scripts and iframes, and the addresses its scripts load", () => {
  const html = `<div class="chart"><iframe src="https://charts.example.org/abc/1/" title="A chart"></iframe>
    <script type="text/javascript" src='//widgets.example.net/embed.js' async></script>
    <script>(function(){var s=document.createElement("script");s.src="https://tracker.example.com/t.js";})();</script>
    <img src="https://images.example.org/a.png"><a href="https://elsewhere.example.org/">Read more</a>
    <iframe src="/same-site/frame"></iframe></div>`;
  expect(hostsInHtml(html).sort((a, b) => (a.host < b.host ? -1 : 1))).toEqual([
    { host: "charts.example.org", kind: "iframe src" },
    { host: "tracker.example.com", kind: "inline script" },
    { host: "widgets.example.net", kind: "script src" },
  ]);
  expect(hostsInHtml("<p>No scripts here, only https://example.org/ in text.</p>")).toEqual([]);
});

test("every string a block's props hold is read, however deep", () => {
  const blocks = [block("Embed", { code: "<script src=x>", options: { nested: [{ html: "<iframe>" }, 3] } }, { children: [block("RawHtml", { html: "<b>bold</b>" })] })];
  expect([...propStrings(blocks)]).toEqual(["<script src=x>", "<iframe>", "<b>bold</b>"]);
});
