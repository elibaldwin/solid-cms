import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { defineConfig } from "../config/define";
import { page } from "../schema/config";
import { f, type RichTextDoc, type RichTextNode } from "../schema/fields";
import { type } from "../schema/types";
import { PublishBlockedError, ReferencedError } from "../server";
import { type InvalidationEvent } from "../cache/invalidation";
import { block, comp, entriesOf, reaches, setup } from "../test/fixture";
import { resolveRichText } from "./resolve";
import { drawnMarks, holdsText, richPlainText } from "./richtext";
import { PAGE_READ_STEPS } from "../db/instrument";

const author = type("author", { name: f.text({ required: true }) });
const article = type("article", {
  title: f.text({ required: true }),
  body: f.richText({ embeds: ["Quote", "Promo"] }),
  note: f.richText(),
});
const components = [
  comp("Quote", { text: f.text({ required: true }), by: f.ref(author, { select: { name: true } }) }),
  comp("Promo", { article: f.ref("article", { select: { title: true, body: true } }) }),
  comp("Text", { body: f.richText({ embeds: ["Quote"] }) }),
];
const story = page("story", {
  route: "/*path",
  fields: { title: f.text({ required: true }), article: f.ref(article, { select: { title: true, body: true } }), intro: f.richText() },
  allow: ["Text"],
});
const input = { types: [author, article], pages: [story], components };
const config = defineConfig(input);

const text = (value: string, ...marks: NonNullable<RichTextNode["marks"]>): RichTextNode => ({ type: "text", text: value, ...(marks.length > 0 ? { marks } : {}) });
const p = (...content: RichTextNode[]): RichTextNode => ({ type: "paragraph", content });
const doc = (...content: RichTextNode[]): RichTextDoc => ({ type: "doc", content });
const image = (asset: string): RichTextNode => ({ type: "image", attrs: { asset } });
const embed = (id: string, kind: string, props: Record<string, unknown>): RichTextNode => ({ type: "embed", attrs: { block: { id, type: kind, props } } });
const link = (ref: string) => ({ type: "link" as const, attrs: { ref } });

let ctx: Awaited<ReturnType<typeof setup>>;
const ids = { ada: "", photo: "", about: "", article: "", page: "", block: "" };
const photo = () => ({ id: ids.photo, type: "asset", url: "/media/p.jpg", width: 800, height: 600, alt: "A pier", mime: "image/jpeg" });

beforeAll(async () => {
  ctx = await setup(config);
  const { cms } = ctx;
  ids.ada = await cms.create("author", { name: "Ada" });
  ids.photo = await cms.create("asset", { url: "/media/p.jpg", width: 800, height: 600, alt: "A pier", mime: "image/jpeg" });
  ids.about = await cms.create("story", { title: "About", path: "/about", blocks: [] });
  ids.article = await cms.create("article", {
    title: "Tides",
    body: doc(
      p(text("Read "), text("about us", link(ids.about)), text(" or "), text("elsewhere", { type: "link", attrs: { href: "https://example.com" } }), text(".")),
      image(ids.photo),
      embed("q1", "Quote", { text: "The sea keeps time.", by: ids.ada }),
      { type: "bulletList", content: [{ type: "listItem", content: [p(text("deep "), text("link", { type: "bold" }, link(ids.about)))] }] },
    ),
  });
  const onPage = block("Text", { body: doc(image(ids.photo), embed("q2", "Quote", { text: "On the page.", by: ids.ada }), p(text("home", link(ids.about)))) });
  ids.page = await cms.create("story", {
    title: "Story",
    path: "/story",
    article: ids.article,
    intro: doc(p(text("See "), text("about", link(ids.about)))),
    blocks: [onPage],
  });
  ids.block = onPage.id;
});
afterAll(() => ctx.raw.close());

describe("PLAT-4: references inside rich text", () => {
  test("links to pages, images and embedded blocks' references are in the reference index", async () => {
    const { cms, db } = ctx;
    const { rows } = await db.query<{ site: string; path: string; target_id: string }>("select site, path, target_id from cms_refs where source_id = $1 and stage = 'draft' order by path", [ids.article]);
    expect(rows).toEqual([
      { site: "#link", path: "body#0", target_id: ids.about },
      { site: "#asset", path: "body#1", target_id: ids.photo },
      { site: "#link", path: "body#2", target_id: ids.about },
      { site: "@Quote.by", path: "body/q1/by", target_id: ids.ada },
    ]);
    // So an image used only inside text is still in use, and can't be deleted from under it.
    expect((await cms.whereUsed(ids.photo)).map((usage) => `${usage.id} ${usage.path}`).sort()).toEqual([`${ids.article} body#1`, `${ids.page} blocks/${ids.block}/body#0`].sort());
    await expect(cms.delete(ids.photo)).rejects.toThrow(ReferencedError);
    // And an article can't be published while it shows something that isn't.
    await expect(cms.publish(ids.article)).rejects.toThrow(PublishBlockedError);
    await expect(cms.create("article", { title: "Bad", body: doc(image("no-such-asset")) })).rejects.toThrow(/references missing entry/);
    await expect(cms.create("article", { title: "Bad", body: doc(image(ids.ada)) })).rejects.toThrow(/must reference a asset, not a author/);
  });

  test("a page, its rich text and the rich text of what it references resolve in the same round tripss", async () => {
    const { cms, log } = ctx;
    for (const id of [ids.ada, ids.photo, ids.about, ids.article, ids.page]) await cms.publish(id);

    log.reset();
    const { page: fetched, deps } = await cms.fetchPage("/story");
    expect(log.count).toBe(PAGE_READ_STEPS);

    // The article is a referenced entry: its body arrives with every reference in it resolved.
    const body = (fetched!.fields.article as { body: RichTextDoc }).body;
    const [first, picture, quote, list] = body.content;
    expect(first!.content![1]).toEqual({ type: "text", text: "about us", marks: [{ type: "link", attrs: { ref: ids.about, href: "/about" } }] });
    expect(first!.content![3]!.marks).toEqual([{ type: "link", attrs: { href: "https://example.com" } }]);
    expect(picture).toEqual({ type: "image", attrs: { asset: photo() } });
    expect(quote!.attrs!.block).toEqual({ id: "q1", type: "Quote", props: { text: "The sea keeps time.", by: { id: ids.ada, type: "author", name: "Ada" } } });
    expect(list!.content![0]!.content![0]!.content![1]!.marks).toEqual([{ type: "bold" }, { type: "link", attrs: { ref: ids.about, href: "/about" } }]);

    // The page's own rich text, in a field and in a block's prop.
    expect((fetched!.fields.intro as RichTextDoc).content[0]!.content![1]!.marks).toEqual([{ type: "link", attrs: { ref: ids.about, href: "/about" } }]);
    const inBlock = (fetched!.blocks[0]!.props.body as RichTextDoc).content;
    expect(inBlock[0]).toEqual({ type: "image", attrs: { asset: photo() } });
    expect((inBlock[1]!.attrs!.block as { props: unknown }).props).toEqual({ text: "On the page.", by: { id: ids.ada, type: "author", name: "Ada" } });
    expect(inBlock[2]!.content![0]!.marks![0]!.attrs).toEqual({ ref: ids.about, href: "/about" });

    // Everything that was read is a dependency, wherever it was found.
    expect(entriesOf(deps)).toEqual([ids.ada, ids.photo, ids.about, ids.article, ids.page].sort());
    // A query sees the same.
    const found = await cms.find(article, { where: { id: ids.article }, select: { body: true, note: true } });
    expect(found[0]!.body!.content[1]).toEqual({ type: "image", attrs: { asset: photo() } });
    expect(found[0]).not.toHaveProperty("note");
  });

  test("what a link or image points at can go away without breaking the text", async () => {
    const { cms } = ctx;
    await cms.unpublish(ids.page);
    const solo = await cms.create("story", { title: "Solo", path: "/solo", blocks: [], intro: doc(p(text("to the story", link(ids.page))), image(ids.photo)) });
    // An unpublished page has no address, so the link has nowhere to go: in a draft read too (OWN-1), which shows the
    // draft of the entry read and nothing else's.
    const draft = await cms.fetchPage("/solo", { stage: "draft" });
    expect((draft.page!.fields.intro as RichTextDoc).content[0]!.content![0]!.marks![0]!.attrs).toEqual({ ref: ids.page });
    await expect(cms.publish(solo)).rejects.toThrow(PublishBlockedError);
    await cms.publish(ids.page);
    await cms.publish(solo);
    const live = await cms.fetchPage("/solo");
    expect((live.page!.fields.intro as RichTextDoc).content[0]!.content![0]!.marks![0]!.attrs).toEqual({ ref: ids.page, href: "/story" });
  });

  test("rich text inside something an embedded block references comes back as stored: the statement stays finite", async () => {
    const { cms, log } = ctx;
    const outer = await cms.create("article", { title: "Outer", body: doc(embed("pr", "Promo", { article: ids.article })) });
    await cms.publish(outer);
    const holder = await cms.create("story", { title: "Holder", path: "/holder", article: outer, blocks: [] });
    await cms.publish(holder);
    log.reset();
    const { page: fetched } = await cms.fetchPage("/holder");
    expect(log.count).toBe(PAGE_READ_STEPS);
    const promo = (fetched!.fields.article as { body: RichTextDoc }).body.content[0]!.attrs!.block as { props: { article: { title: string; body: RichTextDoc } } };
    expect(promo.props.article.title).toBe("Tides");
    // One level in, the image is still the id that was stored.
    expect(promo.props.article.body.content[1]).toEqual({ type: "image", attrs: { asset: ids.photo } });
  });

  test("publishing what an embedded block shows invalidates the pages built from that text", async () => {
    const { cms } = ctx;
    const { deps } = await cms.fetchPage("/story");
    const events: InvalidationEvent[] = [];
    const stop = cms.onInvalidate((event) => void events.push(event));
    await cms.save(ids.ada, { name: "Ada L." });
    await cms.publish(ids.ada);
    stop();
    expect(reaches(deps, events[0]!.tags)).toBe(true);
  });

  test("unsaved content resolves the same way, for the editor", async () => {
    const { cms, log } = ctx;
    const unsaved = block("Text", { body: doc(p(text("x", link(ids.about))), image(ids.photo), embed("q9", "Quote", { text: "Unsaved", by: ids.ada })) });
    log.reset();
    const resolved = await cms.resolveRefs("story", { title: "Unsaved", path: "/unsaved", article: ids.article, blocks: [unsaved] });
    expect(log.count).toBe(PAGE_READ_STEPS);
    const at = `blocks/${unsaved.id}/body`;
    expect(resolved[`${at}#0`]).toEqual([{ id: ids.about, type: "story", path: "/about" }]);
    expect(resolved[`${at}#1`]).toEqual([photo()]);
    expect(resolved[`${at}/q9/by`]).toEqual([{ id: ids.ada, type: "author", name: "Ada L." }]);
    // The referenced article's own text is already put together.
    expect((resolved.article![0] as { body: RichTextDoc }).body.content[1]).toEqual({ type: "image", attrs: { asset: photo() } });

    // The preview turns stored text into what a component receives, without touching the stored document.
    const stored = unsaved.props.body as RichTextDoc;
    const shown = resolveRichText(config, stored, at, resolved);
    expect(shown.content[1]).toEqual({ type: "image", attrs: { asset: photo() } });
    expect(shown.content[0]!.content![0]!.marks![0]!.attrs).toEqual({ ref: ids.about, href: "/about" });
    expect(stored.content[1]).toEqual({ type: "image", attrs: { asset: ids.photo } });
  });

  test("a document is checked all the way down", async () => {
    const { cms } = ctx;
    const refused = (body: RichTextDoc) => cms.create("article", { title: "Checked", body });
    await expect(refused(doc({ type: "script", content: [] }))).rejects.toThrow(/unknown kind "script"/);
    await expect(refused(doc(p(text("x", { type: "glow" } as never))))).rejects.toThrow(/unknown formatting "glow"/);
    await expect(refused(doc(p(text("x", { type: "link", attrs: { href: "JavaScript:alert(1)" } }))))).rejects.toThrow(/isn't safe to follow/);
    await expect(refused(doc(p(text("x", { type: "link", attrs: {} }))))).rejects.toThrow(/leads nowhere/);
    await expect(refused(doc({ type: "image", attrs: {} }))).rejects.toThrow(/image with no asset/);
    await expect(refused(doc(embed("t1", "Text", { body: doc() })))).rejects.toThrow(/body\/t1: component "Text" can't be embedded here/);
    await expect(refused(doc(embed("q1", "Quote", {})))).rejects.toThrow(/body\/q1\/text: is required/);
    await expect(refused(doc(embed("q1", "Quote", { text: "a" }), embed("q1", "Quote", { text: "b" })))).rejects.toThrow(/same id/);
    await expect(refused(doc({ type: "blockquote", content: [{ type: "bulletList", content: [{ type: "listItem", content: [p(text("deep", { type: "nope" } as never))] }] }] }))).rejects.toThrow(/unknown formatting/);
    // The note field allows no embeds at all.
    await expect(cms.create("article", { title: "Note", note: doc(embed("q1", "Quote", { text: "a" })) })).rejects.toThrow(/can't be embedded here/);
    expect(richPlainText(doc(p(text("One "), text("two", { type: "bold" })), { type: "heading", attrs: { level: 2 }, content: [text("Three")] }))).toBe("One two Three");
  });

  test("DESC-1: a document holds text when its plain text, trimmed, isn't empty", () => {
    expect([undefined, doc(), doc(p()), doc(p(text("   "))), doc(p(text(String.fromCharCode(160))), { type: "paragraph", content: [{ type: "hardBreak" }] })].map(holdsText)).toEqual([false, false, false, false, false]);
    expect(holdsText(doc(p(), p(text(" The tide rises. "))))).toBe(true);
  });

  test("only a static component with props and nothing else can be embedded", () => {
    const withEmbed = (extra: ReturnType<typeof comp>) => () => defineConfig({ ...input, components: [...components, extra, comp("Host", { body: f.richText({ embeds: [extra.name] }) })] });
    expect(() => defineConfig({ ...input, components: [...components, comp("Host", { body: f.richText({ embeds: ["Nope"] }) })] })).toThrow(/not a registered component/);
    expect(withEmbed({ ...comp("Live", {}), mode: "interactive" })).toThrow(/interactive/);
    expect(withEmbed(comp("Box", {}, { children: {} }))).toThrow(/has slots/);
    expect(withEmbed(comp("List", { items: f.query("article", { select: { title: true }, limit: 3 }) }))).toThrow(/query prop/);
  });
});

test("MARK-1: marks are drawn with a highlight innermost, and a theme's highlight stands in for a plain one beside it", () => {
  const plain = { type: "highlight", attrs: { token: "highlight.default" } };
  const theme = { type: "highlightTheme", attrs: { theme: "MAGENTA" } };
  const size = { type: "textSize", attrs: { token: "text.display-1" } };
  const bold = { type: "bold" };
  expect(drawnMarks([plain, theme, size])).toEqual([size, theme]);
  expect(drawnMarks([plain, bold, size])).toEqual([bold, size, plain]);
  expect(drawnMarks(undefined)).toBeUndefined();
});
