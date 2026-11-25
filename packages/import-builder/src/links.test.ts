import { expect, test } from "bun:test";
import { defineConfig, f, type ComponentDef, type FieldMap } from "@cms/core";
import { blocksOf, type BlockContext } from "./blocks";
import { htmlToDoc } from "./richtext";
import { parseRedirects, siteLinks } from "./links";
import { holdsAddress, makeConverter, newScope, transformEntry, type TransformContext } from "./transform";

const pages = new Map([
  ["/reports/state-of-the-union", { id: "page-sotu" }],
  ["/answers/new-name", { id: "page-answer" }],
]);
const site = () =>
  siteLinks(
    { hosts: ["usafacts.org", "www.usafacts.org"], previewHosts: ["builder.usafacts.org"], redirects: parseRedirects("from,to\n/answers/old-name,/answers/new-name\n/signup,https://usafacts.org/newsletter\n") },
    (path) => pages.get(path),
  );

test("LINK-1: an address on the site's hosts is its path from the root, its query and fragment kept and a doubled slash made one", () => {
  const links = site();
  links.begin("e1");
  expect(links.path("https://usafacts.org/reports/state-of-the-union/")).toBe("/reports/state-of-the-union/");
  expect(links.path("http://www.usafacts.org/data/topics?x=1#top")).toBe("/data/topics?x=1#top");
  expect(links.path("https://usafacts.org//articles/which-states")).toBe("/articles/which-states");
  expect(links.path("//usafacts.org/search")).toBe("/search");
});

test("LINK-2: the site's other hosts, other sites, paths and text that isn't one address are left as they are", () => {
  const links = site();
  links.begin("e1");
  for (const address of ["https://cdn.usafacts.org/chart.png", "https://newsletter.usafacts.org/x", "https://media.usafacts.org/a", "https://static.usafacts.org/b", "https://staticweb.usafacts.org/c", "https://annualreport.usafacts.org/", "https://data.mcp.usafacts.org/", "https://example.org/usafacts.org", "/already/a/path", "see https://usafacts.org/x for more"]) expect(links.path(address)).toBe(address);
  expect(links.report()).toEqual({ toEntry: 0, toPath: 0, nowhere: [], preview: [] });
});

test("LINK-1: in a link field, a page in the import is a link to its entry, its redirects followed; anything else is its path", () => {
  const links = site();
  links.begin("e1");
  expect(links.link("https://usafacts.org/reports/state-of-the-union/")).toEqual({ type: "internal", ref: "page-sotu" });
  expect(links.link("https://usafacts.org/answers/old-name")).toEqual({ type: "internal", ref: "page-answer" });
  expect(links.link("https://usafacts.org/reports/state-of-the-union/#charts")).toEqual({ type: "external", url: "/reports/state-of-the-union/#charts" });
  expect(links.link("https://usafacts.org/topics/economy")).toEqual({ type: "external", url: "/topics/economy" });
  expect(links.link("https://example.org/")).toBeUndefined();
});

test("LINK-3 and LINK-4: the report counts by kind, lists the paths that are neither a page nor a redirect with their links, and Builder's preview hosts apart; an entry transformed again counts once", () => {
  const links = site();
  for (const round of [1, 2]) {
    links.begin("e1");
    links.link("https://usafacts.org/reports/state-of-the-union");
    links.path("https://usafacts.org/topics/economy");
    links.path("https://usafacts.org/topics/economy/");
    links.path("https://usafacts.org/signup");
    links.path("https://builder.usafacts.org/data");
    expect(round).toBeGreaterThan(0);
  }
  expect(links.report()).toEqual({ toEntry: 1, toPath: 4, nowhere: [{ path: "/topics/economy", links: 1 }, { path: "/data", links: 1 }, { path: "/topics/economy/", links: 1 }].sort((a, b) => b.links - a.links || a.path.localeCompare(b.path)), preview: [{ path: "/data", links: 1 }] });
});

test("LINK-1 and LINK-2: in stored HTML a link's href is rewritten, and an image's address, a stylesheet's and a link's text aren't", () => {
  const links = site();
  links.begin("e1");
  const html = '<a class="x" href="https://usafacts.org/data/">https://usafacts.org/data/</a><img src="https://usafacts.org/logo.png"><link rel="canonical" href="https://usafacts.org/page">';
  expect(links.html(html)).toBe('<a class="x" href="/data/">https://usafacts.org/data/</a><img src="https://usafacts.org/logo.png"><link rel="canonical" href="https://usafacts.org/page">');
  expect(links.expectedHtml(html)).toBe(links.html(html));
});

test("LINK-1 and LINK-2: a text field holds an address to rewrite when it is named for a link, and not for an image, a file, share metadata or a page's own address", () => {
  for (const path of ["url", "x.y.canonicalUrl", "seo.ogUrl", "card.imageUrl", "chart.remoteJsonUrl", "video.videoUrl", "embedUrl", "shareLink", "title"]) expect(holdsAddress(path)).toBe(false);
  for (const path of ["builder-1.url", "menuItems[2].url", "ctaUrl", "items[0].linkUrl", "learnMoreUrl", "linkHref"]) expect(holdsAddress(path)).toBe(true);
});

const def = (name: string, props: FieldMap, slots = {}): ComponentDef => ({ name, mode: "static", props, slots, impl: null });
const config = defineConfig({
  components: [
    def("Box", { to: f.link() }, { children: {} }),
    def("RichText", { body: f.richText() }),
    def("Button", { label: f.text(), to: f.link() }),
    def("RawHtml", { html: f.text() }),
    def("LinkedTile", { title: f.text(), url: f.text(), image: f.text() }),
  ],
});
const mapping = { components: { "": "Box", Text: "RichText", "Core:Button": "Button", "Custom Code": "RawHtml", LinkedTile: "LinkedTile" }, renamed: {}, models: {} } as unknown as BlockContext["mapping"];
const contextFor = (available: (id: string) => boolean) => {
  const links = site();
  const notes = { add: () => {} } as unknown as BlockContext["notes"];
  const transform = { config, mapping, available, exists: (id: string) => id.startsWith("page-"), assets: new Set(), palette: new Map(), dangling: "null", inlineAssets: false, notes, site: links } as unknown as TransformContext;
  const scope = newScope("e1", "page");
  links.begin("e1");
  const convert = makeConverter(transform, scope);
  const doc = (html: string) => htmlToDoc(html, { styles: {}, tokens: {}, rules: config.richText, themes: new Set(), assets: new Set(), leftover: () => {}, link: links.path });
  const ctx: BlockContext = { config, mapping, convert, notes, palette: new Map(), symbol: () => ({ byState: new Map([["url", [{ block: "builder-card", type: "Box", prop: "to" }]]]) }) as never, richText: (html) => doc(html), at: "e1", entry: "e1" };
  return { links, scope, ctx };
};
const element = (id: string, more: Record<string, unknown>) => ({ "@type": "@builder.io/sdk:Element", id, ...more });

test("LINK-1: each place a block stores a link: a button's link, a linked box, a text prop, rich text, stored HTML and a symbol use's value", () => {
  const { ctx, links } = contextFor(() => true);
  const blocks = blocksOf(
    [
      element("b-button", { component: { name: "Core:Button", options: { text: "Read", link: "https://usafacts.org/reports/state-of-the-union/" } } }),
      element("b-box", { tagName: "a", linkUrl: "https://www.usafacts.org/answers/old-name" }),
      element("b-tile", { component: { name: "LinkedTile", options: { title: "SOTU", url: "https://usafacts.org/reports/state-of-the-union/", image: "https://usafacts.org/tile.png" } } }),
      element("b-text", { component: { name: "Text", options: { text: '<p><a href="https://usafacts.org/topics/economy">https://usafacts.org/topics/economy</a></p>' } } }),
      element("b-html", { component: { name: "Custom Code", options: { code: '<a href="https://usafacts.org/data">Data</a><img src="https://usafacts.org/x.png">' } } }),
      element("b-use", { component: { name: "Symbol", options: { symbol: { entry: "card", data: { url: "https://usafacts.org/reports/state-of-the-union" } } } } }),
    ],
    ctx,
  );
  const byId = new Map(blocks.map((block) => [block.id, block.props]));
  expect(byId.get("b-button")!.to).toEqual({ type: "internal", ref: "page-sotu" });
  expect(byId.get("b-box")!.to).toEqual({ type: "internal", ref: "page-answer" });
  expect(byId.get("b-tile")).toMatchObject({ url: "/reports/state-of-the-union/", image: "https://usafacts.org/tile.png" });
  const text = (byId.get("b-text")!.body as { content: { content: { text: string; marks: { attrs: { href: string } }[] }[] }[] }).content[0]!.content[0]!;
  expect(text.marks[0]!.attrs.href).toBe("/topics/economy");
  expect(text.text).toBe("https://usafacts.org/topics/economy");
  expect(byId.get("b-html")!.html).toBe('<a href="/data">Data</a><img src="https://usafacts.org/x.png">');
  expect(byId.get("b-use")!.overrides).toEqual({ "builder-card": { type: "Box", props: { to: { type: "internal", ref: "page-sotu" } } } });
  expect(links.report().toEntry).toBe(3);
});

test("LINK-1: a link to a page not loaded yet waits for it, as a reference does, and is the same link once it is loaded", () => {
  const waiting = contextFor(() => false);
  const [first] = blocksOf([element("b-box", { tagName: "a", linkUrl: "https://usafacts.org/reports/state-of-the-union" })], waiting.ctx);
  expect(first!.props.to).toBeUndefined();
  expect([...waiting.scope.waiting]).toEqual(["page-sotu"]);
  const loaded = contextFor(() => true);
  const [second] = blocksOf([element("b-box", { tagName: "a", linkUrl: "https://usafacts.org/reports/state-of-the-union" })], loaded.ctx);
  expect(second!.props.to).toEqual({ type: "internal", ref: "page-sotu" });
});

test("LINK-1: a text field that holds HTML has its links' hrefs as the site's paths, and its text as it is", () => {
  const types = defineConfig({ types: [{ name: "explainer", fields: { methodology: f.multiline() } } as never] });
  const ctx = { config: types, mapping: { models: { explainer: "explainer" }, renamed: {} }, available: () => true, exists: () => true, assets: new Set(), palette: new Map(), dangling: "null", inlineAssets: false, notes: { add: () => {} }, site: site() } as unknown as TransformContext;
  const methodology = '<p>See <a href="https://usafacts.org/methodology/" target="_blank">https://usafacts.org/methodology/</a>.</p>';
  const done = transformEntry({ name: "explainer" } as never, { id: "x1", data: { methodology } } as never, ctx);
  expect(done!.entry.data.methodology).toBe('<p>See <a href="/methodology/" target="_blank">https://usafacts.org/methodology/</a>.</p>');
});

test("LINK-1: an entry's menu items are the site's paths, and importing it twice gives the same entry and the same counts", () => {
  const types = defineConfig({ types: [{ name: "header", fields: { menuItems: f.array(f.object({ title: f.text(), url: f.text() })) } } as never] });
  const links = site();
  const ctx = { config: types, mapping: { models: { header: "header" }, renamed: {} }, available: () => true, exists: () => true, assets: new Set(), palette: new Map(), dangling: "null", inlineAssets: false, notes: { add: () => {} }, site: links } as unknown as TransformContext;
  const entry = { id: "h1", data: { menuItems: [{ title: "Reports", url: "https://usafacts.org/reports/state-of-the-union/" }, { title: "Newsletter", url: "https://newsletter.usafacts.org/" }] } };
  const once = transformEntry({ name: "header" } as never, entry as never, ctx);
  const twice = transformEntry({ name: "header" } as never, entry as never, ctx);
  expect(once!.entry.data.menuItems).toEqual([{ title: "Reports", url: "/reports/state-of-the-union/" }, { title: "Newsletter", url: "https://newsletter.usafacts.org/" }]);
  expect(twice!.entry.data).toEqual(once!.entry.data);
  expect(links.report().toPath).toBe(1);
});

test("LINK-1: a relative address in a page's content leads where it does on the live site, whose addresses end with a slash; elsewhere it stays", () => {
  const links = site();
  links.begin("p1", "/answers/how-many-jobs/country/united-states");
  expect(links.path("../../state/washington-dc")).toBe("/answers/how-many-jobs/state/washington-dc");
  expect(links.path("articles/what-happens/")).toBe("/answers/how-many-jobs/country/united-states/articles/what-happens/");
  expect(links.link("../../state/texas")).toEqual({ type: "external", url: "/answers/how-many-jobs/state/texas" });
  for (const kept of ["/already/rooted", "#section", "?q=1", "mailto:a@b.org", "https://example.org/x"]) expect(links.path(kept)).toBe(kept);
  // Not paths: another site's address without its scheme, and text with spaces; the site's own without its scheme is its path.
  expect(links.path("www.bea.gov/data/intl-trade")).toBe("www.bea.gov/data/intl-trade");
  expect(links.path("Just the Facts About US Immigration: Steve Ballmer")).toBe("Just the Facts About US Immigration: Steve Ballmer");
  expect(links.path("National, State, and County Housing Unit Totals: 2020-2024")).toBe("National, State, and County Housing Unit Totals: 2020-2024");
  expect(links.path("usafacts.org/methodology/")).toBe("/methodology/");
  links.begin("fragment-1");
  expect(links.path("../../state/washington-dc")).toBe("../../state/washington-dc");
  // Only the site's own address counts as rewritten: relative paths aren't the site's host.
  expect(links.report().toPath).toBe(1);
});

