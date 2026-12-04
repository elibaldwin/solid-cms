import { afterAll, beforeAll, expect, test } from "bun:test";
import { defineConfig, HIDDEN_PROPERTY, type Block, type CmsConfig, type ComponentDef, f, type FieldMap, type } from "@cms/core";
import { createAssetLibrary, fileStorage, sharpTransformer } from "@cms/core/assets";
import { createCms, type Cms } from "@cms/core/server";
import { syncSchema } from "@cms/core/sync";
import { createTestDb, type TestDb } from "@cms/core/testing";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { ASSETS, IDS, asset, writeFixtureExport } from "../fixtures/export";
import { analyze } from "./analyze";
import { readAuditFacts } from "./audit-db";
import { blocksOf, stateKey, stylesOf, type BlockContext } from "./blocks";
import { htmlToDoc } from "./richtext";
import { fillBlocks, firstPropOf, makeConverter, newScope, type TransformContext } from "./transform";
import { generate } from "./generate";
import { emptyState, load, type LoadReport } from "./load";
import { openExport } from "./source";

let dir: string;
let app: string;
let db: TestDb;
let cms: Cms;
let report: LoadReport;
let config: CmsConfig;
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "import-builder-blocks-"));
  await writeFixtureExport(join(dir, "export"), { assets: join(dir, "assets") });
  const source = openExport(join(dir, "export"));
  // The picker's values are references here (MAP-7).
  const generated = await generate(source, { fields: { "Answer link.answerPage": { field: f.ref("answer-page", { select: { title: true } }) } }, keep: ["Chart wrapper.shareImage"] });
  app = join(import.meta.dir, "..", `.tmp-blocks-${process.pid}`);
  // The generated config imports the override from the app's import.config.ts.
  await mkdir(app, { recursive: true });
  await writeFile(join(app, "import.config.ts"), 'import { f } from "@cms/core";\nexport const fields = { "Answer link.answerPage": { field: f.ref("answer-page", { select: { title: true } }) } };\n');
  for (const [path, text] of Object.entries(generated.files)) {
    await mkdir(dirname(join(app, path)), { recursive: true });
    await writeFile(join(app, path), text);
  }
  await writeFile(join(app, "src/placeholder.ts"), "export const placeholder = (_label: string, _slots: readonly string[]) => () => null;\n");
  const module = (await import(join(app, "src/generated/config.ts"))) as Record<string, never>;
  config = defineConfig({ components: module.components, types: module.types, pages: module.pages, tokens: module.tokens, richText: { highlightThemes: module.highlightThemes }, remoteHosts: module.remoteHosts });
  db = await createTestDb();
  await syncSchema(db, config);
  cms = createCms({ config, db });
  const { analysis, index } = await analyze(source, { assets: openExport(join(dir, "assets")) });
  const library = createAssetLibrary({ cms, storage: fileStorage({ dir: join(dir, "media"), baseUrl: "/media" }), transformer: sharpTransformer() });
  report = await load(source, { cms, mapping: generated.mapping, analysis, index, state: emptyState(), assets: { source: openExport(join(dir, "assets")), library } });
});
afterAll(async () => {
  await db.close();
  await rm(app, { recursive: true, force: true });
  await rm(dir, { recursive: true, force: true });
});

const blocksOfPage = async (id: string) => ((await cms.get(id, "published"))?.data.blocks ?? []) as Block[];

test("MAP-3: desktop-first styles become mobile-first, a value only small screens have is undone above them, and a palette color is its token", () => {
  const notes = { add: () => {} };
  expect(stylesOf({ large: { marginTop: "40px", color: "#2f855a" }, medium: { marginTop: "24px" }, small: { marginTop: "12px", WebkitLineClamp: "2" } }, { palette: new Map([["#2f855a", "palette.moss.500"]]), notes, at: "" })).toEqual({
    "": { "margin-top": { raw: "12px" }, color: { token: "palette.moss.500" }, "-webkit-line-clamp": { raw: "2" } },
    md: { "margin-top": { raw: "24px" }, "-webkit-line-clamp": { raw: "unset" } },
    lg: { "margin-top": { raw: "40px" } },
  });
});

test("MAP-3: a block hidden at a size is hidden for that size's range alone, and shown as it was elsewhere", () => {
  const notes = { add: () => {} };
  const styles = (responsive: Record<string, Record<string, unknown>>) => stylesOf(responsive, { palette: new Map(), notes, at: "" });
  expect(styles({ large: { position: "relative" }, small: { display: "none" } })).toEqual({ "": { position: { raw: "relative" }, [HIDDEN_PROPERTY]: { raw: "true" } } });
  expect(styles({ large: { display: "flex" }, medium: { display: "none" } })).toEqual({ "": { [HIDDEN_PROPERTY]: { raw: "true" } }, md: { [HIDDEN_PROPERTY]: { raw: "true" } }, lg: { display: { raw: "flex" } } });
  expect(styles({ large: { display: "none" }, small: { display: "block" } })).toEqual({ "": { display: { raw: "block" } }, md: { [HIDDEN_PROPERTY]: { raw: "true" } }, lg: { [HIDDEN_PROPERTY]: { raw: "true" } } });
  // Builder's large covers the site's wider breakpoints too.
  const config = { tokens: { "breakpoint.md": "48rem", "breakpoint.lg": "64rem", "breakpoint.xl": "80rem" } } as unknown as CmsConfig;
  expect(stylesOf({ large: { display: "none" }, medium: { display: "flex" } }, { palette: new Map(), notes, at: "", config })).toEqual({ "": { display: { raw: "flex" } }, lg: { [HIDDEN_PROPERTY]: { raw: "true" } }, xl: { [HIDDEN_PROPERTY]: { raw: "true" } } });
});

test("MAP-2 and MAP-4: elements become blocks with their ids, props, slots, element and anchor; Quill text becomes a document; the pixel goes", async () => {
  const blocks = await blocksOfPage(IDS.answer);
  expect(blocks.map((block) => block.type)).toEqual(["RichText", "RichText", "Chart wrapper", "Chart wrapper", "Chart wrapper", "LegacyBanner", "Fragment", "Box"]);
  expect(blocks.every((block) => block.id.startsWith("builder-") && !block.id.startsWith("builder-pixel"))).toBe(true);
  const [gauge, text, remote, library, gone, , , box] = blocks;
  // SAFE-12: Quill's image inside a paragraph is an image, with the paragraph's text on either side of it.
  const gaugeDoc = gauge!.props.body as { content: { type: string; attrs?: unknown; content?: { text: string }[] }[] };
  expect(gaugeDoc.content.map((node) => node.type)).toEqual(["paragraph", "image", "paragraph"]);
  expect(gaugeDoc.content[1]!.attrs).toEqual({ asset: ASSETS.ok });
  expect(gaugeDoc.content.map((node) => node.content?.map((run) => run.text).join("") ?? "")).toEqual(["The gauge: ", "", " on the hill."]);
  expect(text!.styles).toEqual({ "": { "margin-top": { raw: "12px" }, color: { raw: "rgb(20, 20, 20)" } }, md: { "margin-top": { raw: "24px" } }, lg: { "margin-top": { raw: "40px" } } });
  const marks = ((text!.props.body as { content: { content: { text: string; marks?: unknown[] }[] }[] }).content[0]!.content).filter((run) => run.marks).map((run) => [run.text, run.marks]);
  // With no body color configured, a grey lighter than black isn't residue: it is kept, flagged (RT-3).
  expect(marks).toEqual([
    ["near-black,", [{ type: "textColor", attrs: { legacy: "rgb(77, 77, 77)" } }]],
    ["a palette purple,", [{ type: "textColor", attrs: { legacy: "#6d28d9" } }]],
    ["large", [{ type: "textSize", attrs: { token: "text.large" } }]],
    ["a highlight", [{ type: "highlightTheme", attrs: { theme: "MAGENTA" } }]],
  ]);
  expect(remote!.props).toEqual({ title: "Rain by month", image: { url: "https://charts.example.org/rain/hill.png" }, 20: 3 });
  expect(library!.props.image).toEqual({ asset: ASSETS.ok });
  expect((gone!.props.image as { url: string }).url).toContain(ASSETS.gone);
  // FILES-3: a file's address in an option the inputs don't declare, kept by import.config.ts, is its asset too where
  // the file came; where it didn't, it stays the address and is counted with the files kept as addresses.
  expect(library!.props.shareImage as string).toMatch(new RegExp(`^/media/${ASSETS.ok}/`));
  expect(gone!.props.shareImage).toBe(asset(ASSETS.gone));
  expect(report.issues["asset.kept-as-address"]?.samples?.some((sample: string) => sample.includes("shareImage"))).toBe(true);
  expect(box).toMatchObject({ type: "Box", anchor: "more", props: { element: "section" }, slots: { children: [{ type: "Spacer", props: { height: 8 } }] } });
});

test("LEGACY-1: a block's options its component's inputs don't declare, and import.config.ts doesn't keep, are dropped and counted", async () => {
  const [spacer] = await blocksOfPage(IDS.answerValley);
  expect(spacer?.type).toBe("Spacer");
  expect(spacer!.props).toEqual({ height: 4, legacy: true });
  expect(report.issues["option.dropped.Spacer"]).toMatchObject({ kind: "legacy", count: 1, samples: [expect.stringContaining(": unit")] });
  // A built-in left a placeholder, since the site has a component of its block's name, keeps Builder's inputs.
  const button = (await blocksOfPage(IDS.howTo)).find((block) => block.type === "Core:Button");
  expect(button?.props).toEqual({ text: "Get a gauge", openLinkInNewTab: true });
});

test("MAP-5: a symbol is a fragment, a plain state binding its parameter, and each use an instance giving its value", async () => {
  const fragment = await cms.get(IDS.symbol, "published");
  const inner = fragment!.data.blocks as Block[];
  // The second text's binding is an expression and its text empty: the binding is said, and the empty block goes.
  expect(inner.map((block) => block.type)).toEqual(["RichText", "RichText"]);
  // SAFE-12: the state is bound in two places, and both are parameters the instance sets.
  expect(fragment!.data).toMatchObject({ name: "Section title", params: [{ block: inner[0]!.id, prop: "body", label: "title" }, { block: inner[1]!.id, prop: "body", label: "title" }] });
  const instance = (await blocksOfPage(IDS.answer))[6]!;
  const hillRain = { type: "RichText", props: { body: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Hill rain" }] }] } } };
  expect(instance.props).toEqual({ fragment: IDS.symbol, overrides: { [inner[0]!.id]: hillRain, [inner[1]!.id]: hillRain } });
  const howTo = (await blocksOfPage(IDS.howTo)).filter((block) => !["Answer link", "Station card", "Related", "Tabs", "Core:Button", "Columns"].includes(block.type));
  expect(howTo.map((block) => block.type)).toEqual(["Callout", "Callout", "Fragment", "Missing symbol"]);
  expect(howTo[0]!.slots?.body?.map((block) => block.type)).toEqual(["RichText"]);
  // A slot's blocks kept as { blocks: [...] } are the slot's too.
  expect(howTo[1]!.slots?.body?.map((block) => block.type)).toEqual(["RichText"]);
  expect(howTo[3]!.props).toEqual({ symbol: IDS.missingSymbol });
  expect(report.issues["symbol.inline-copy"]?.count).toBe(1);
  expect(report.issues["symbol.missing"]?.count).toBe(1);
  expect(report.issues["binding.expression"]?.count).toBeGreaterThan(0);
  // A page reads with its fragment's blocks in place, the instance's value in them.
  const page = await cms.fetchPage("/answers/rain-on-the-hill");
  expect(page.page?.blocks[6]?.slots?.content?.[1]?.props.body).toEqual({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Hill rain" }] }] });
  expect(page.page?.blocks[6]?.slots?.content?.[0]?.props.body).toEqual({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Hill rain" }] }] });
});

test("MAP-7: a pointer, a copy of a page and a page's path are references; a path to no page, and a pointer to the wrong type, are said", async () => {
  const links = (await blocksOfPage(IDS.howTo)).filter((block) => block.type === "Answer link").map((block) => block.props.answerPage);
  expect(links).toEqual([IDS.answer, IDS.answerValley, IDS.answer, undefined, undefined]);
  // The pointer, the copy and the path, and the pointer to a topic.
  expect(report.issues["reference.from-pointer"]?.count).toBe(4);
  // TEST-5: so the round trip finds each of them explained.
  expect(report.roundTrip.differences).toBe(0);
  expect(report.issues["reference.path-unmatched"]?.samples[0]).toContain("/answers/nowhere");
  expect(report.issues["reference.wrong-type"]?.count).toBe(1);
  // In the reference index like any other, so where-used sees them.
  expect((await cms.whereUsed(IDS.answer)).map((usage) => usage.id)).toContain(IDS.howTo);
});

test("SAFE-12: references that name no model, to one model or several, and a JSON field that holds one, are references in the index", async () => {
  const related = (await blocksOfPage(IDS.howTo)).filter((block) => block.type === "Related").map((block) => block.props);
  expect(related).toEqual([{ topic: IDS.topicRain, page: IDS.answer }, { page: IDS.howToNumbered }]);
  // Both, and the question's JSON field that held a reference, are where-used of what they point at.
  expect((await cms.whereUsed(IDS.howToNumbered)).map((usage) => usage.id)).toContain(IDS.howTo);
  expect((await cms.get(IDS.questionWithLegacy, "published"))?.data.seeAlso).toBe(IDS.topicRain);
  expect((await cms.whereUsed(IDS.topicRain)).map((usage) => usage.id)).toEqual(expect.arrayContaining([IDS.howTo, IDS.questionWithLegacy]));
  // A reference inside a JSON field's items: the JSON is kept as it was, with a list of its references beside it.
  const howTo = (await cms.get(IDS.howTo, "published"))!.data;
  expect((howTo.steps as { title: string }[]).map((step) => step.title)).toEqual(["Read the gauge", "Write it down"]);
  expect(howTo.stepsRefs).toEqual([IDS.questionWithLegacy]);
  expect((await cms.whereUsed(IDS.questionWithLegacy)).map((usage) => usage.id)).toEqual([IDS.howTo]);
  // A block inside a list's items is left out, and said for that entry and block, which the round trip reads (TEST-5).
  expect(report.issues["blocks.nested-dropped"]).toMatchObject({ kind: "lossy", count: 1 });
});

test("HOME-2, MATCH-4: Columns keeps each column's blocks and the space between them, and doesn't report them dropped", async () => {
  const columns = (await blocksOfPage(IDS.howTo)).find((block) => block.type === "Columns")!;
  const texts = (columns.slots?.children ?? []).map((box) => (box.slots?.children ?? []).map((inner) => JSON.stringify(inner.props.body)));
  expect(texts).toEqual([[expect.stringContaining("Left column")], [expect.stringContaining("Right column")]]);
  expect(report.issues["blocks.nested-dropped"]?.samples.some((sample) => sample.endsWith(": columns"))).toBe(false);
  // Its space between the columns is kept, in pixels, and Builder's default 20 where the block has none.
  expect((await blocksOfPage(IDS.howTo)).filter((block) => block.type === "Columns").map((block) => block.props.space)).toEqual([52, 20]);
  // Each column's width, and where the row stacks, are kept, not reported dropped.
  expect([columns.props.widths, columns.props.stackAt]).toEqual([[30, 70], "mobile"]);
  expect(report.issues["option.dropped.Columns"]?.samples.some((sample) => /width|stackColumnsAt/.test(sample)) ?? false).toBe(false);
});

test("MAP-4: a Text block's notes on words come with it, each note's HTML a document, where its component takes them; elsewhere they are said", () => {
  const richText = f.richText({ headings: [1, 2] });
  const def = (props: FieldMap): ComponentDef => ({ name: "RichText", mode: "static", props, slots: {}, impl: null });
  const withNotes = def({ body: richText, annotations: f.array(f.object({ target: f.text(), content: richText })) });
  const plain = def({ body: richText });
  const element = {
    "@type": "@builder.io/sdk:Element",
    id: "builder-notes",
    component: { name: "Text", options: { text: "<p>All participating schools.</p>", annotations: [{ target: "participating schools", content: "<p>Schools that take part.</p>" }] } },
  };
  const run = (def: typeof withNotes) => {
    const said: string[] = [];
    const config = defineConfig({ components: [def] });
    const notes = { add: (key: string) => said.push(key) } as unknown as BlockContext["notes"];
    const doc = (html: string) => htmlToDoc(html, { styles: { headings: [1, 2] }, tokens: {}, rules: config.richText, themes: new Set(), assets: new Set(), leftover: () => {} });
    const mapping = { components: { Text: "RichText" }, renamed: {} } as unknown as BlockContext["mapping"];
    const transform = { config, mapping, available: () => true, exists: () => true, assets: new Set(), palette: new Map(), dangling: "null", inlineAssets: false, notes, richText: (html: string) => doc(html) } as TransformContext;
    const scope = newScope("page", "page");
    const blocks = blocksOf([element], { config, mapping, convert: makeConverter(transform, scope), notes, palette: new Map(), symbol: () => undefined, richText: (html) => doc(html), at: "page", entry: "page" });
    return { block: blocks[0]!, said };
  };
  const kept = run(withNotes);
  expect(kept.block.props.annotations).toEqual([{ target: "participating schools", content: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Schools that take part." }] }] } }]);
  expect(kept.said).not.toContain("option.dropped.Text");
  const dropped = run(plain);
  expect(dropped.block.props.annotations).toBeUndefined();
  expect(dropped.said).toContain("option.dropped.Text");
});

test("MAP-4: in a Text block that stores a size, a paragraph and a list item are large as live draws them, as Quill's Huge; bare text, headings and a paragraph with a size of its own keep the block's", () => {
  const def: ComponentDef = { name: "RichText", mode: "static", props: { body: f.richText({ headings: [3], sizes: "text" }) }, slots: {}, impl: null };
  const config = { ...defineConfig({ components: [def] }), tokens: { "text.huge": "1.25rem", "text.small": "0.875rem" } } as CmsConfig;
  const notes = { add: () => {} } as unknown as BlockContext["notes"];
  const doc = (html: string, large?: boolean) => htmlToDoc(html, { styles: { headings: [3], sizes: "text" }, tokens: config.tokens as Record<string, string>, rules: config.richText, themes: new Set(), assets: new Set(), leftover: () => {}, ...(large ? { large: "text.huge" } : {}) });
  const mapping = { components: { Text: "RichText" }, renamed: {} } as unknown as BlockContext["mapping"];
  const transform = { config, mapping, available: () => true, exists: () => true, assets: new Set(), palette: new Map(), dangling: "null", inlineAssets: false, notes, richText: (html: string) => doc(html) } as TransformContext;
  const body = (text: string, responsiveStyles?: Record<string, Record<string, string>>) => {
    const element = { "@type": "@builder.io/sdk:Element", id: "builder-text", component: { name: "Text", options: { text } }, ...(responsiveStyles ? { responsiveStyles } : {}) };
    const [block] = blocksOf([element], { config, mapping, convert: makeConverter(transform, newScope("page", "page")), notes, palette: new Map(), symbol: () => undefined, richText: (html, _field, _path, options) => doc(html, options?.large), at: "page", entry: "page" });
    return block!.props.body;
  };
  const huge = { type: "textSize", attrs: { token: "text.huge" } };
  const small = { type: "textSize", attrs: { token: "text.small" } };
  const html = '<h3>Head</h3><p>One <strong>bold</strong></p><p>Mixed <span class="ql-size-small">small</span></p><ul><li>Item</li></ul>';
  expect(body(html, { large: { fontSize: "16px", lineHeight: "120%" } })).toEqual({
    type: "doc",
    content: [
      { type: "heading", attrs: { level: 3 }, content: [{ type: "text", text: "Head" }] },
      { type: "paragraph", content: [{ type: "text", text: "One ", marks: [huge] }, { type: "text", text: "bold", marks: [huge, { type: "bold" }] }] },
      { type: "paragraph", content: [{ type: "text", text: "Mixed " }, { type: "text", text: "small", marks: [small] }] },
      { type: "bulletList", content: [{ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Item", marks: [huge] }] }] }] },
    ],
  });
  // With nothing stored, the site's large text reaches the paragraphs as it is: nothing is written.
  expect(JSON.stringify(body(html))).not.toContain("text.huge");
  // Bare text takes the block's size on live too.
  expect(JSON.stringify(body("Just the facts", { large: { fontSize: "16px" } }))).not.toContain("text.huge");
});

test("MAP-5: a symbol's parameter is read from a binding as Builder wrote it or as it compiled it; other expressions aren't parameters", () => {
  expect(stateKey("state.title")).toBe("title");
  expect(stateKey(" state.title; ")).toBe("title");
  expect(stateKey("var _virtual_index=state.title;return _virtual_index")).toBe("title");
  expect(stateKey("var _virtual_index = state.image; return _virtual_index;")).toBe("image");
  expect(stateKey("var _virtual_index=state.item.link;return _virtual_index")).toBeUndefined();
  expect(stateKey("var a=state.title;return b")).toBeUndefined();
  expect(stateKey("'<h4>' + state.title + '</h4>'")).toBeUndefined();
});

test("MAP-5 and MAP-2: a box drawn as a link is a linked box, its href bound to the symbol's state a parameter, and a use's address its link", () => {
  const def = (name: string, props: FieldMap, slots = {}): ComponentDef => ({ name, mode: "static", props, slots, impl: null });
  const config = defineConfig({ components: [def("Box", { to: f.link() }, { children: {} }), def("RichText", { body: f.richText() })] });
  const said: string[] = [];
  const notes = { add: (key: string) => said.push(key) } as unknown as BlockContext["notes"];
  const mapping = { components: { "": "Box", Text: "RichText" }, renamed: {} } as unknown as BlockContext["mapping"];
  const transform = { config, mapping, available: () => true, exists: () => true, assets: new Set(), palette: new Map(), dangling: "null", inlineAssets: false, notes } as unknown as TransformContext;
  const convert = makeConverter(transform, newScope("card", "symbol"));
  const ctx = (bindings?: BlockContext["bindings"]): BlockContext => ({ config, mapping, convert, notes, palette: new Map(), symbol: () => ({ byState: new Map([["url", [{ block: "builder-box", type: "Box", prop: "to" }]]]) }) as never, richText: () => undefined, at: "card", entry: "card", ...(bindings ? { bindings } : {}) });
  const params: { block: string; prop: string; label: string }[] = [];
  const [box] = blocksOf([{ "@type": "@builder.io/sdk:Element", id: "builder-box", tagName: "a", bindings: { href: "var _virtual_index=state.url;return _virtual_index" } }], ctx({ params }));
  expect(params).toEqual([{ block: "builder-box", prop: "to", label: "url" }]);
  expect(box!.props.element).toBeUndefined();
  const [plainLink] = blocksOf([{ "@type": "@builder.io/sdk:Element", id: "builder-a", tagName: "a", properties: { href: "/budget/" } }], ctx());
  expect(plainLink!.props.to).toEqual({ type: "external", url: "/budget/" });
  const [use] = blocksOf([{ "@type": "@builder.io/sdk:Element", id: "builder-use", component: { name: "Symbol", options: { symbol: { entry: "card", data: { url: "/just-the-facts/budget/" } } } } }], ctx());
  expect(use!.props.overrides).toEqual({ "builder-box": { type: "Box", props: { to: { type: "external", url: "/just-the-facts/budget/" } } } });
  expect(said).not.toContain("block.tag");
  expect(said).not.toContain("block.properties");
  expect(said).not.toContain("binding.expression");
});

test("FILES-3, FILES-5: a Builder file's address in a JSON value, a text field or a link is the file's address in the library where it came", () => {
  const def = (name: string, props: FieldMap): ComponentDef => ({ name, mode: "static", props, slots: {}, impl: null });
  const config = defineConfig({ components: [def("AssetList", { buttons: f.json() }), def("ButtonCard", { button1: f.object({ url: f.text() }), to: f.link() })] });
  const said: string[] = [];
  const notes = { add: (key: string) => said.push(key) } as unknown as BlockContext["notes"];
  const mapping = { components: { AssetList: "AssetList", ButtonCard: "ButtonCard" }, renamed: {} } as unknown as BlockContext["mapping"];
  const came = "d0000000000000000000000000000001";
  const lost = "d0000000000000000000000000000002";
  const transform = { config, mapping, available: () => true, exists: () => true, assets: new Set([came]), assetUrls: new Map([[came, `/media/${came}/lesson.docx`]]), palette: new Map(), dangling: "null", inlineAssets: false, notes } as unknown as TransformContext;
  const convert = makeConverter(transform, newScope("page", "page"));
  const ctx: BlockContext = { config, mapping, convert, notes, palette: new Map(), symbol: () => undefined, richText: () => undefined, at: "page", entry: "page" };
  const word = (id: string) => `https://cdn.builder.io/o/assets%2F${"0".repeat(32)}%2F${id}?alt=media&token=t`;
  const options = [{ label: "Download Word doc", document: word(came) }, { label: "Old", document: word(lost) }, { label: `See ${word(came)}` }];
  const [list] = blocksOf([{ "@type": "@builder.io/sdk:Element", id: "builder-list", component: { name: "AssetList", options: { buttons: [{ options }] } } }], ctx);
  expect(list!.props.buttons).toEqual([{ options: [{ label: "Download Word doc", document: `/media/${came}/lesson.docx` }, { label: "Old", document: word(lost) }, { label: `See ${word(came)}` }] }]);
  expect(said.filter((key) => key === "asset.kept-as-address")).toHaveLength(1);
  // A text field or a link that holds the address, as a button's does.
  const [card] = blocksOf([{ "@type": "@builder.io/sdk:Element", id: "builder-card", component: { name: "ButtonCard", options: { button1: { url: word(came) }, to: word(came) } } }], ctx);
  expect(card!.props.button1).toEqual({ url: `/media/${came}/lesson.docx` });
  expect(card!.props.to).toMatchObject({ url: `/media/${came}/lesson.docx` });
});

test("REL-1: a page field can come from the first block of a component on the page, in reading order, inside others too", () => {
  const blocks = [
    { id: "a", type: "Box", props: {}, slots: { children: [{ id: "b", type: "DataUpdateStatus", props: { dataUpdateStatusKey: "" } }, { id: "c", type: "DataUpdateStatus", props: { dataUpdateStatusKey: "UPDATING_MONTHLY" } }] } },
    { id: "d", type: "DataUpdateStatus", props: { dataUpdateStatusKey: "UPDATING_ANNUALLY" } },
  ];
  expect(firstPropOf(blocks, "DataUpdateStatus", "dataUpdateStatusKey")).toBe("UPDATING_MONTHLY");
  expect(firstPropOf(blocks, "Callout", "title")).toBeUndefined();
});

test("AUDIT-1: the audit reads from the database the blocks of each component and the values of each choice field", async () => {
  const facts = await readAuditFacts(db, config);
  expect(facts.blocks["Station card"]).toBeGreaterThan(0);
  expect(facts.blocks["Chart wrapper"]).toBeGreaterThan(0);
  expect(facts.blocks["Missing component"]).toBeUndefined();
  expect(Object.keys(facts.values["Station card.layout"] ?? {})).toEqual(["wide"]);
});

test("issue 58: a wrapper the config unwraps is replaced by the blocks it held, whatever its options; an empty one goes; each is said", () => {
  const def = (name: string, props: FieldMap, slots = {}): ComponentDef => ({ name, mode: "static", props, slots, impl: null });
  const config = defineConfig({ components: [def("Box", {}, { children: {} }), def("RichText", { body: f.richText() })] });
  const said: string[] = [];
  const notes = { add: (key: string) => said.push(key) } as unknown as BlockContext["notes"];
  const mapping = { components: { "": "Box", Text: "RichText" }, renamed: {} } as unknown as BlockContext["mapping"];
  const transform = { config, mapping, available: () => true, exists: () => true, assets: new Set(), palette: new Map(), dangling: "null", inlineAssets: false, notes } as unknown as TransformContext;
  const ctx: BlockContext = { config, mapping, convert: makeConverter(transform, newScope("page", "page")), notes, palette: new Map(), symbol: () => undefined, richText: (html) => html, at: "page", entry: "page", unwrap: { Wrapper: "the site no longer draws it" } };
  const element = (id: string, more: Record<string, unknown>) => ({ "@type": "@builder.io/sdk:Element", id, ...more });
  const text = (id: string, words: string) => element(id, { component: { name: "Text", options: { text: `<h2>${words}</h2>` } } });
  const blocks = blocksOf(
    [
      text("before", "Before"),
      element("old", { component: { name: "Wrapper", options: { showWithBrandRefresh: false } }, responsiveStyles: { large: { paddingTop: "8px" } }, children: [element("spacer", {}), text("heading", "Which places have the most?")] }),
      element("empty", { component: { name: "Wrapper", options: { showWithBrandRefresh: false } } }),
      element("box", { children: [element("inner", { component: { name: "Wrapper", options: { showWithBrandRefresh: true } }, children: [text("nested", "Nested")] })] }),
    ],
    ctx,
  );
  expect(blocks.map((block) => block.id)).toEqual(["before", "spacer", "heading", "box"]);
  expect(blocks[2]!.props.body).toBe("<h2>Which places have the most?</h2>");
  expect(blocks[3]!.slots!.children!.map((block) => block.id)).toEqual(["nested"]);
  expect(said.filter((key) => key === "unwrapped.Wrapper")).toHaveLength(2);
  expect(said).toContain("unwrapped.empty.Wrapper");
  expect(said).toContain("unwrapped.styles.Wrapper");
  expect(said.some((key) => key.startsWith("block.unmapped") || key.startsWith("component.gone"))).toBe(false);
});

test("TZ-3: in a site with a zone, a date and time that is a picked day is stored as its midnight there, and said; a real time and a date stay", () => {
  const config = defineConfig({ site: { timeZone: "America/Los_Angeles" } });
  const said: string[] = [];
  const notes = { add: (key: string) => void said.push(key) } as unknown as TransformContext["notes"];
  const transform = { config, mapping: { components: {}, renamed: {} }, available: () => true, exists: () => true, assets: new Set(), palette: new Map(), dangling: "null", inlineAssets: false, notes } as unknown as TransformContext;
  const convert = makeConverter(transform, newScope("article", "article"));
  expect(convert.value(f.datetime(), "2025-06-23T05:00:00.000Z", "publishedTimestamp")).toBe("2025-06-23T07:00:00.000Z");
  expect(convert.value(f.datetime(), "2025-06-23T00:00:00.000Z", "publishedTimestamp")).toBe("2025-06-23T07:00:00.000Z");
  expect(convert.value(f.datetime(), "2025-06-24T02:13:00.000Z", "updatedTimestamp")).toBe("2025-06-24T02:13:00.000Z");
  expect(convert.value(f.date(), "2025-06-23T05:00:00.000Z", "date")).toBe("2025-06-23");
  expect(said).toEqual(["value.datetime-day", "value.datetime-day"]);
});

test("SPOT-3: a reference to an entry of any type the field takes is kept, and a fill reads the Builder options the props were made from", () => {
  const def = (name: string, props: FieldMap): ComponentDef => ({ name, mode: "static", props, slots: {}, impl: null });
  const page = f.refAny(["story", "answer"], { select: { story: { title: true }, answer: { title: true } } });
  const config = defineConfig({ types: [type("story", { title: f.text() }), type("answer", { title: f.text() })], components: [def("Card", { page, description: f.text() }), def("StoryCard", { page: f.ref("story", { select: { title: true } }) })] });
  const said: string[] = [];
  const notes = { add: (key: string) => said.push(key) } as unknown as BlockContext["notes"];
  const mapping = { components: { Card: "Card", StoryCard: "StoryCard" }, renamed: {}, models: { story: "story", answer: "answer" } } as unknown as BlockContext["mapping"];
  const transform = { config, mapping, available: () => true, exists: () => true, pages: { at: () => undefined, model: () => "answer" }, assets: new Set(), palette: new Map(), dangling: "null", inlineAssets: false, notes } as unknown as TransformContext;
  const ctx: BlockContext = { config, mapping, convert: makeConverter(transform, newScope("page", "page")), notes, palette: new Map(), symbol: () => undefined, richText: () => undefined, at: "page", entry: "page" };
  const pointer = { "@type": "@builder.io/core:Reference", id: "a1", model: "answer", value: { id: "a1", data: { title: "Tides", description: "How high the sea comes." } } };
  const element = (name: string) => ({ "@type": "@builder.io/sdk:Element", id: `builder-${name}`, component: { name, options: { page: pointer } } });
  const blocks = blocksOf([element("Card"), element("StoryCard")], ctx);
  expect(blocks.map((block) => block.props.page)).toEqual(["a1", undefined]);
  expect(said).toContain("reference.wrong-type");
  const fill = { Card: (props: Readonly<Record<string, unknown>>, options: Readonly<Record<string, unknown>>) => ({ props: { ...props, description: (options.page as typeof pointer).value.data.description }, filled: ["description"] }) };
  fillBlocks(blocks, fill, () => {});
  expect(blocks[0]!.props).toEqual({ page: "a1", description: "How high the sea comes." });
});
