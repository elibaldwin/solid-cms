import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import type { Block } from "../schema/blocks";
import { findBlock } from "../content/ops";
import { migrateBlocks, migrateEntryData } from "../migrate/content";
import { ConfigError, page } from "../schema/config";
import { defineConfig } from "../config/define";
import { f, type QueryList } from "../schema/fields";
import { fragmentType, type } from "../schema/types";
import { PublishBlockedError, ReferencedError, type GlobalSelect } from "../server";
import { type InvalidationEvent } from "../cache/invalidation";
import { comp, entriesOf, setup } from "../test/fixture";
import { PAGE_READ_STEPS } from "../db/instrument";

const category = type("category", { name: f.text({ required: true }) });
const product = type("product", { name: f.text({ required: true }), category: f.ref(category, { select: { name: true } }) });
const settings = type("siteSettings", { siteName: f.text({ required: true }), header: f.ref("fragment", { select: { name: true } }) }, { singleton: true });
const components = [
  comp("Text", { body: f.text({ required: true }) }),
  comp("Section", { heading: f.text() }, { children: {} }),
  comp("Cta", { label: f.text({ required: true }), to: f.link() }),
  comp("Card", { product: f.ref(product, { select: { name: true, category: { name: true } } }), note: f.text() }),
  comp("Shelf", {
    category: f.ref(category, { select: { name: true } }),
    items: f.query(product, { select: { name: true }, where: { category: { prop: "category" } }, orderBy: { name: "asc" }, limit: 10 }),
  }),
  comp("Grid", {}, { cells: { allow: ["Card"] } }),
];
const landing = page("landing", { route: "/*path", fields: { title: f.text({ required: true }) }, allow: components });
const strict = page("strict", { route: "/strict/:slug", fields: { title: f.text({ required: true }) }, allow: ["Card", "Grid"] });
const config = defineConfig({ types: [fragmentType(), category, product, settings], pages: [landing, strict], components });

let ctx: Awaited<ReturnType<typeof setup>>;
const ids = { tools: "", toys: "", hammer: "", saw: "", ball: "", other: "", home: "", a: "", b: "", c: "", header: "", settings: "" };
const globals: Record<string, GlobalSelect> = { settings: { type: "siteSettings", select: { siteName: true, header: { name: true } } } };
const instance = (id: string, fragment: string, overrides?: Record<string, { type: string; props: Record<string, unknown> }>): Block => ({ id, type: "Fragment", props: { fragment, ...(overrides ? { overrides } : {}) } });
const promo = () => ({
  name: "Promo",
  blocks: [
    { id: "s1", type: "Section", props: { heading: "Promo" }, slots: { children: [{ id: "t1", type: "Text", props: { body: "Inside" } }, instance("ia", ids.b, { k1: { type: "Card", props: { product: ids.saw } } })] } },
    { id: "sh", type: "Shelf", props: { category: ids.tools } },
  ],
  params: [
    { block: "s1", prop: "heading", label: "Heading" },
    { block: "t1", prop: "body" },
    { block: "sh", prop: "category" },
  ],
});
const homeBlocks = (): Block[] => [
  instance("p1", ids.a, { s1: { type: "Section", props: { heading: "First" } }, t1: { type: "Text", props: { body: "" } }, sh: { type: "Shelf", props: { category: ids.toys } } }),
  instance("p2", ids.a, { s1: { type: "Section", props: { heading: "Second" } } }),
  { id: "x", type: "Text", props: { body: "plain" } },
];

beforeAll(async () => {
  ctx = await setup(config);
  const { cms } = ctx;
  ids.tools = await cms.create("category", { name: "Tools" });
  ids.toys = await cms.create("category", { name: "Toys" });
  ids.hammer = await cms.create("product", { name: "Hammer", category: ids.tools });
  ids.saw = await cms.create("product", { name: "Saw", category: ids.tools });
  ids.ball = await cms.create("product", { name: "Ball", category: ids.toys });
  ids.other = await cms.create("landing", { title: "Other", path: "/other", blocks: [] });
  // Three deep: the page places Promo, which places Row, which places Badge.
  ids.c = await cms.create("fragment", {
    name: "Badge",
    blocks: [{ id: "c1", type: "Cta", props: { label: "Buy", to: { type: "internal", ref: ids.other } } }],
    params: [{ block: "c1", prop: "label" }, { block: "c1", prop: "to" }],
  });
  ids.b = await cms.create("fragment", {
    name: "Row",
    blocks: [{ id: "k1", type: "Card", props: { product: ids.hammer, note: "n" } }, instance("ib", ids.c, { c1: { type: "Cta", props: { label: "From the row" } } })],
    params: [{ block: "k1", prop: "product" }],
  });
  ids.a = await cms.create("fragment", promo());
  ids.header = await cms.create("fragment", { name: "Header", blocks: [{ id: "h1", type: "Text", props: { body: "Site" } }, { id: "hs", type: "Shelf", props: { category: ids.tools } }, instance("hc", ids.c)], params: [] });
  ids.settings = await cms.create("siteSettings", { siteName: "Shop", header: ids.header });
  ids.home = await cms.create("landing", { title: "Home", path: "/", blocks: homeBlocks() });
});
afterAll(() => ctx.raw.close());

const shelf = (names: string[]) => expect.objectContaining({ items: names.map((name) => expect.objectContaining({ name })), total: names.length });

describe("FRAG-6: fetching", () => {
  test("FETCH-5: a page can't be published while a fragment it places isn't, nor a fragment while one inside it isn't", async () => {
    const { cms } = ctx;
    for (const id of [ids.tools, ids.toys, ids.hammer, ids.saw, ids.ball, ids.other]) await cms.publish(id);
    await expect(cms.publish(ids.home)).rejects.toThrow(PublishBlockedError);
    await expect(cms.publish(ids.a)).rejects.toThrow(/blocks\/ia\/fragment points at unpublished/);
    for (const id of [ids.c, ids.b, ids.a, ids.header, ids.settings, ids.home]) await cms.publish(id);
  });

  test("FETCH-2: fragments nested three deep, with parameters and a query inside, arrive in the page's same round trips", async () => {
    const { cms, log } = ctx;
    log.reset();
    const result = await cms.fetchPage("/", { globals });
    expect(log.count).toBe(PAGE_READ_STEPS);

    const [first, second, plain] = result.page!.blocks;
    // An instance keeps its place and holds the fragment's blocks, each under the instance's id.
    expect(first).toMatchObject({ id: "p1", type: "Fragment", props: { fragment: { id: ids.a, name: "Promo" } } });
    expect(first!.props.overrides).toBeUndefined();
    const [section, list] = first!.slots!.content!;
    // A parameter the instance sets; one it leaves empty, which falls back; and blocks that are no parameter at all.
    expect(section).toMatchObject({ id: "p1__s1", type: "Section", props: { heading: "First" } });
    expect(section!.slots!.children![0]).toEqual({ id: "p1__t1", type: "Text", props: { body: "Inside" } });
    // The second level: its reference parameter is resolved like any reference, to the depth the component asks for.
    const row = section!.slots!.children![1]!;
    expect(row).toMatchObject({ id: "p1__ia", type: "Fragment" });
    expect(row.slots!.content![0]).toEqual({ id: "p1__ia__k1", type: "Card", props: { product: { id: ids.saw, type: "product", name: "Saw", category: { id: ids.tools, type: "category", name: "Tools" } }, note: "n" } });
    // The third level: a parameter set by the fragment in between, and a link it left alone, resolved to an address.
    expect(row.slots!.content![1]!.slots!.content).toEqual([{ id: "p1__ia__ib__c1", type: "Cta", props: { label: "From the row", to: { type: "internal", ref: ids.other, href: "/other" } } }]);
    // A query inside a fragment runs for each place the fragment is used, with that place's parameters.
    expect(list).toMatchObject({ id: "p1__sh", type: "Shelf", props: { category: { id: ids.toys, name: "Toys" } } });
    expect((list!.props.items as QueryList<{ name: string }>).items.map((item) => item.name)).toEqual(["Ball"]);

    // The same fragment again, with other parameters: no block of the two has the other's id or its values.
    expect(second!.slots!.content![0]).toMatchObject({ id: "p2__s1", props: { heading: "Second" } });
    expect(second!.slots!.content![1]!.props.items).toEqual(shelf(["Hammer", "Saw"]));
    expect(second!.slots!.content![1]!.props.category).toMatchObject({ id: ids.tools });
    expect(plain).toEqual({ id: "x", type: "Text", props: { body: "plain" } });

    // The page depends on every fragment at every depth, on what they reference, and on what their queries list.
    expect(entriesOf(result.deps)).toEqual(expect.arrayContaining([ids.home, ids.a, ids.b, ids.c, ids.saw, ids.other, ids.toys]));
    expect(result.deps).toEqual(expect.arrayContaining([`type:product:category=${ids.toys}`, `type:product:category=${ids.tools}`]));
  });

  test("READ-1: fragments nested as deep as the config allows read in the same round trips as a page with none", async () => {
    const { cms, log } = ctx;
    let inner = "";
    for (let level = config.maxDepth; level >= 1; level--) {
      const blocks: Block[] = [{ id: `t${level}`, type: "Text", props: { body: `Level ${level}` } }, ...(inner ? [instance(`n${level}`, inner)] : [])];
      inner = await cms.create("fragment", { name: `Level ${level}`, blocks, params: [] });
      await cms.publish(inner);
    }
    await cms.publish(await cms.create("landing", { title: "Deep", path: "/deep", blocks: [instance("d", inner)] }));
    await cms.publish(await cms.create("landing", { title: "Flat", path: "/flat", blocks: [{ id: "f", type: "Text", props: { body: "Flat" } }] }));
    const steps = [];
    for (const path of ["/flat", "/deep"]) {
      log.reset();
      await cms.fetchPage(path);
      steps.push(log.count);
    }
    expect(steps).toEqual([PAGE_READ_STEPS, PAGE_READ_STEPS]);
    let block = (await cms.fetchPage("/deep")).page!.blocks[0];
    for (let level = 1; level <= config.maxDepth; level++) {
      expect(block!.slots!.content![0]!.props.body).toBe(`Level ${level}`);
      block = block!.slots!.content![1];
    }
  });

  test("FRAG-5: a fragment a global points at comes with the page, ready to render, whether or not there is a page", async () => {
    const { cms, log } = ctx;
    log.reset();
    const result = await cms.fetchPage<{ settings: { siteName: string; header: { id: string; type: string; name: string } } }>("/", { globals });
    const missing = await cms.fetchPage("/no-such-page", { globals });
    expect(log.count).toBe(2 * PAGE_READ_STEPS);
    expect(result.globals.settings.header).toEqual({ id: ids.header, type: "fragment", name: "Header" });
    const header = result.fragments[ids.header]!;
    expect(header.map((block) => block.id)).toEqual([`${ids.header}__h1`, `${ids.header}__hs`, `${ids.header}__hc`]);
    expect(header[1]!.props.items).toEqual(shelf(["Hammer", "Saw"]));
    expect(header[2]!.slots!.content).toEqual([{ id: `${ids.header}__hc__c1`, type: "Cta", props: { label: "Buy", to: { type: "internal", ref: ids.other, href: "/other" } } }]);
    // Only fragments pointed at from outside a block tree are listed by themselves.
    expect(Object.keys(result.fragments)).toEqual([ids.header]);
    expect(result.deps).toEqual(expect.arrayContaining([ids.header, ids.settings]));
    expect(missing.page).toBeNull();
    expect(missing.fragments[ids.header]).toEqual(header);
  });

  test("OWN-1: a fragment's draft shows in its own preview only, not in a draft read of a page; published, a parameter it stops offering falls back", async () => {
    const { cms } = ctx;
    const next = promo();
    next.blocks[0]!.props.heading = "Promo, reworked";
    next.params = next.params.filter((param) => param.prop !== "heading");
    await cms.save(ids.a, next);
    const heading = async (stage: "draft" | "published") => (await cms.fetchPage("/", { stage })).page!.blocks.slice(0, 2).map((block) => block.slots!.content![0]!.props.heading);
    expect(await heading("published")).toEqual(["First", "Second"]);
    expect(await heading("draft")).toEqual(["First", "Second"]);
    // The fragment editor previews the fragment's own draft, which is the content it sends.
    const own = await cms.resolveContent("fragment", (await cms.get(ids.a, "draft"))!.data, { id: ids.a });
    expect(own.fragments[ids.a]).toBeUndefined();
    await cms.publish(ids.a);
    expect(await heading("published")).toEqual(["Promo, reworked", "Promo, reworked"]);
    await cms.save(ids.a, promo());
    await cms.publish(ids.a);
  });

  test("the editor gets unsaved content's fragments with it: each as saved, with its references by path, in the same round tripss", async () => {
    const { cms, log } = ctx;
    log.reset();
    const { resolved, fragments } = await cms.resolveContent("landing", { title: "Home", path: "/", blocks: homeBlocks() });
    expect(log.count).toBe(PAGE_READ_STEPS);
    expect(Object.keys(fragments).sort()).toEqual([ids.a, ids.b, ids.c].sort());
    expect(fragments[ids.a]).toMatchObject({ name: "Promo", params: promo().params, blocks: promo().blocks });
    // A fragment's own references are by its own paths; an instance's parameter values are by the paths of where it is.
    expect(fragments[ids.b]!.resolved["blocks/k1/product"]).toEqual([expect.objectContaining({ id: ids.hammer })]);
    expect(fragments[ids.a]!.resolved["blocks/ia/overrides/k1/product"]).toEqual([expect.objectContaining({ id: ids.saw })]);
    expect(resolved["blocks/p1/overrides/sh/category"]).toEqual([expect.objectContaining({ id: ids.toys })]);
    // A query inside a fragment is answered once per place, under the id its block has there.
    expect(resolved["blocks/p1__sh/items"]).toEqual([shelf(["Ball"])]);
    expect(resolved["blocks/p2__sh/items"]).toEqual([shelf(["Hammer", "Saw"])]);
  });
});

describe("FRAG-4: parameter values", () => {
  test("are checked against the field they stand in for, and their references are indexed like any others", async () => {
    const { cms, db } = ctx;
    const save = (overrides: Record<string, { type: string; props: Record<string, unknown> }>) => cms.save(ids.home, { title: "Home", path: "/", blocks: [instance("p1", ids.a, overrides)] });
    await expect(save({ s1: { type: "Nope", props: {} } })).rejects.toThrow(/blocks\/p1\/overrides\/s1: uses unknown component "Nope"/);
    await expect(save({ s1: { type: "Section", props: { colour: "red" } } })).rejects.toThrow(/blocks\/p1\/overrides\/s1\/colour: is not a declared field/);
    await expect(save({ s1: { type: "Section", props: { heading: 5 } } })).rejects.toThrow(/blocks\/p1\/overrides\/s1\/heading: must be text/);
    await expect(save({ sh: { type: "Shelf", props: { items: [] } } })).rejects.toThrow(/computed and can't be a parameter/);
    await expect(save({ sh: { type: "Shelf", props: { category: "no-such-category" } } })).rejects.toThrow(/references missing entry/);
    await expect(save({ sh: { type: "Shelf", props: { category: ids.hammer } } })).rejects.toThrow(/must reference a category, not a product/);

    const { rows } = await db.query<{ site: string; path: string; target_id: string }>("select site, path, target_id from cms_refs where source_id = $1 and stage = 'published' and path like '%overrides%' order by path", [ids.home]);
    expect(rows).toEqual([{ site: "@Shelf.category", path: "blocks/p1/overrides/sh/category", target_id: ids.toys }]);
    expect((await cms.whereUsed(ids.toys)).some((usage) => usage.id === ids.home && usage.path === "blocks/p1/overrides/sh/category")).toBe(true);
  });
});

describe("FRAG-7: integrity", () => {
  test("a fragment that would contain itself, directly or through others, is refused", async () => {
    const { cms } = ctx;
    const badge = (await cms.get(ids.c))!.data;
    await expect(cms.save(ids.c, { ...badge, blocks: [...(badge.blocks as Block[]), instance("self", ids.c)] })).rejects.toThrow(/blocks\/self: would put the fragment inside itself/);
    // Promo holds Row, which holds Badge: Badge can't hold Promo.
    await expect(cms.save(ids.c, { ...badge, blocks: [...(badge.blocks as Block[]), instance("loop", ids.a)] })).rejects.toThrow(/blocks\/loop: would put the fragment inside itself, through "Promo"/);
    await expect(cms.create("fragment", { name: "Fine", blocks: [instance("ok", ids.c)], params: [] })).resolves.toBeString();
  });

  test("a fragment in use can't be deleted or unpublished, and says where it is used", async () => {
    const { cms } = ctx;
    const refused = await cms.delete(ids.b).catch((error: unknown) => error);
    expect(refused).toBeInstanceOf(ReferencedError);
    expect((refused as ReferencedError).usages).toEqual(expect.arrayContaining([expect.objectContaining({ id: ids.a, type: "fragment", path: "blocks/ia/fragment" })]));
    await expect(cms.unpublish(ids.c)).rejects.toThrow(ReferencedError);
    expect((await cms.whereUsed(ids.a)).filter((usage) => usage.stage === "published").map((usage) => `${usage.type} ${usage.path}`)).toEqual(["landing blocks/p1/fragment", "landing blocks/p2/fragment"]);
  });

  test("CACHE-3: publishing a fragment invalidates every page that uses it, directly or through another fragment", async () => {
    const { cms } = ctx;
    const events: InvalidationEvent[] = [];
    const stop = cms.onInvalidate((event) => void events.push(event));
    const badge = (await cms.get(ids.c))!.data;
    await cms.save(ids.c, { ...badge, blocks: [{ id: "c1", type: "Cta", props: { label: "Buy now", to: { type: "internal", ref: ids.other } } }] });
    await cms.publish(ids.c);
    stop();
    // Home places Promo, which places Row, which places Badge. The site settings' header places Badge too.
    expect(events).toHaveLength(1);
    expect(events[0]!.tags).toContain(ids.c);
    const page = await cms.fetchPage("/", { globals });
    expect(page.fragments[ids.header]![2]!.slots!.content![0]!.props.label).toBe("Buy now");
    // A page names every fragment it places, at any depth, so the fragment's own tag reaches it.
    expect(page.deps).toEqual(expect.arrayContaining([ids.a, ids.b, ids.c, ids.header]));
    expect(page.deps.filter((dep) => events[0]!.tags.includes(dep))).toEqual([ids.c]);
  });

  test("a copy of a fragment keeps its parameters, pointed at the copy's own blocks", async () => {
    const { cms } = ctx;
    const copy = (await cms.get(await cms.duplicate(ids.a)))!.data;
    expect(copy.name).toBe("Promo (copy)");
    const blocks = copy.blocks as Block[];
    const params = copy.params as { block: string; prop: string }[];
    expect(params.map((param) => param.prop)).toEqual(["heading", "body", "category"]);
    expect(params.map((param) => findBlock(blocks, param.block)?.type)).toEqual(["Section", "Text", "Shelf"]);
    expect(findBlock(blocks, "s1")).toBeUndefined();
  });
});

describe("FRAG-8: placement", () => {
  test("a fragment goes only where every component at its top may, whatever the depth it is placed at", async () => {
    const { cms } = ctx;
    const words = await cms.create("fragment", { name: "Words", blocks: [{ id: "w", type: "Text", props: { body: "Hello" } }], params: [] });
    const cards = await cms.create("fragment", { name: "Cards", blocks: [{ id: "k", type: "Card", props: { product: ids.hammer } }], params: [] });
    // A fragment whose top is another fragment counts as what is at the top of that one.
    const wrapped = await cms.create("fragment", { name: "Wrapped words", blocks: [instance("in", words)], params: [] });
    const grid = (fragment: string) => cms.create("landing", { title: "Grid", path: `/grid-${fragment}`, blocks: [{ id: "g", type: "Grid", props: {}, slots: { cells: [instance("cell", fragment)] } }] });
    await expect(grid(words)).rejects.toThrow(/blocks\/cell: fragment "Words" has Text at its top, which is not allowed here/);
    await expect(grid(wrapped)).rejects.toThrow(/blocks\/cell: fragment "Wrapped words" has Text at its top/);
    await expect(grid(cards)).resolves.toBeString();
    // The same at the top of a page whose type allows only some components.
    await expect(cms.create("strict", { title: "S", path: "/strict/a", blocks: [instance("top", words)] })).rejects.toThrow(/blocks\/top: fragment "Words" has Text at its top/);
    await expect(cms.create("strict", { title: "S", path: "/strict/b", blocks: [instance("top", cards)] })).resolves.toBeString();
    // And a fragment is not a way around a slot's list by another name.
    await expect(cms.create("strict", { title: "S", path: "/strict/c", blocks: [{ id: "t", type: "Text", props: { body: "no" } }] })).rejects.toThrow(/component "Text" is not allowed here/);
  });

  test("the config refuses a fragment type of its own making, a component with the built-in's name, and a fragment inside text", () => {
    expect(() => defineConfig({ types: [type("fragment", { title: f.text() })] })).toThrow(ConfigError);
    expect(() => defineConfig({ types: [fragmentType()], components: [comp("Fragment", {})] })).toThrow(/built-in component/);
    expect(() => defineConfig({ types: [fragmentType(), type("note", { body: f.richText({ embeds: ["Fragment"] }) })] })).toThrow(/not inside text/);
    // Without the type there is no such component.
    expect(defineConfig({ components: [comp("Text", {})] }).components.has("Fragment")).toBe(false);
  });
});

describe("FRAG-10: migrations", () => {
  const before = defineConfig({ types: [fragmentType()], components: [comp("Title", { text: f.text(), size: f.text() }), comp("Old", { note: f.text() })] });
  const after = defineConfig({
    types: [fragmentType()],
    components: [{ ...comp("Headline", { heading: f.text(), size: f.text({ default: "m" }) }), renamedFrom: ["Title"], version: 2, migrations: { 2: ({ text, ...rest }) => ({ size: "m", ...rest, heading: text }) } }],
    removedComponents: { Old: "remove" },
  });
  const stored = {
    name: "Banner",
    blocks: [{ id: "t", type: "Title", props: { text: "Hello" } }, { id: "o", type: "Old", props: { note: "gone" } }],
    params: [{ block: "t", prop: "text", label: "Words" }, { block: "t", prop: "size" }, { block: "o", prop: "note" }],
  };

  test("a renamed component and a renamed prop are followed by the parameters that point at them", () => {
    expect(before.components.has("Title")).toBe(true);
    expect(migrateEntryData(after, "fragment", stored)).toEqual({
      name: "Banner",
      blocks: [{ id: "t", type: "Headline", props: { size: "m", heading: "Hello" }, v: 2 }],
      // The first follows its prop to its new name, the second stays, and the third goes with its block.
      params: [{ block: "t", prop: "heading", label: "Words" }, { block: "t", prop: "size" }],
    });
  });

  test("and by the values each instance gives them, without picking up values the instance never set", () => {
    const placed: Block[] = [{ id: "i", type: "Fragment", props: { fragment: "f1", overrides: { t: { type: "Title", props: { text: "Mine" } }, o: { type: "Old", props: { note: "x" } } } } }];
    expect(migrateBlocks(after, placed)).toEqual([{ id: "i", type: "Fragment", props: { fragment: "f1", overrides: { t: { type: "Headline", props: { heading: "Mine" }, v: 2 } } } }]);
    // Content that is current already is left as it is.
    expect(migrateBlocks(after, migrateBlocks(after, placed))).toEqual(migrateBlocks(after, placed));
  });
});
