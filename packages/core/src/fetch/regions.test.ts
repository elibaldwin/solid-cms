import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { defineConfig } from "../config/define";
import type { InvalidationEvent } from "../cache/invalidation";
import { moveEntriesSql } from "../migrate/move";
import { ConfigError, page, region, regionBlock, regionFragmentId } from "../schema/config";
import { f } from "../schema/fields";
import { fragmentType, type } from "../schema/types";
import { ensureRegions, RegionFragmentError } from "../server";
import { comp, entriesOf, setup } from "../test/fixture";
import { PAGE_READ_STEPS } from "../db/instrument";

const components = [
  comp("Text", { body: f.text({ required: true }) }),
  // A header as one component: its own fields, a list of links among them (REGION-1).
  comp("Bar", { tagline: f.text({ default: "Since 1871" }), links: f.array(f.object({ label: f.text({ required: true }), to: f.link({ required: true }) }), { default: [] }), switch: f.boolean({ default: true }) }),
];
const settings = type("siteSettings", { siteName: f.text({ required: true }), header: f.ref("fragment", { select: { name: true } }) }, { singleton: true });
const landing = page("landing", { route: "/*path", fields: { title: f.text({ required: true }) }, allow: ["Text"] });
const bare = page("bare", { route: "/bare/:slug", fields: { title: f.text({ required: true }) }, allow: ["Text"], regions: ["header"] });
// The header is a component; the footer opts in to blocks (REGION-2).
const layout = { regions: { header: region({ label: "Site header", component: "Bar" }), footer: region({ label: "Site footer", blocks: { allow: ["Text"] } }) } };
const config = defineConfig({ types: [fragmentType(), settings], pages: [landing, bare], components, layout });
const text = (id: string, body: string) => ({ id, type: "Text", props: { body } });

let ctx: Awaited<ReturnType<typeof setup>>;
const events: InvalidationEvent[] = [];
beforeAll(async () => {
  ctx = await setup(config);
  ctx.cms.onInvalidate((event) => void events.push(event));
});
afterAll(() => ctx.db.close());

describe("LAYOUT-1, REGION-1 and REGION-2: regions in the config", () => {
  test("each region is one fragment, with an id from its name: one component, or blocks it opts in to", () => {
    expect([...config.regions.values()]).toEqual([
      { name: "header", label: "Site header", fragment: "region-header", component: "Bar" },
      { name: "footer", label: "Site footer", fragment: "region-footer", allow: ["Text"] },
    ]);
    expect(regionFragmentId("header")).toBe("region-header");
    // A component given as its definition is the same as by its name.
    const bar = components[1]!;
    expect([...defineConfig({ types: [fragmentType()], components, layout: { regions: { header: region({ label: "Site header", component: bar }) } } }).regions.values()][0]!.component).toBe("Bar");
  });

  test("names are checked, a fragment type is needed, a region is a known component or blocks, and a page type names only regions there are", () => {
    expect(() => defineConfig({ types: [fragmentType()], components, layout: { regions: { "Site Header": region({ label: "Site header", component: "Bar" }) } } })).toThrow(ConfigError);
    expect(() => defineConfig({ types: [], components, layout: { regions: { header: region({ label: "Site header", component: "Bar" }) } } })).toThrow("fragmentType()");
    expect(() => defineConfig({ types: [fragmentType()], components, layout: { regions: { header: region({ label: "Site header", component: "Masthead" }) } } })).toThrow('"Masthead"');
    expect(() => defineConfig({ types: [fragmentType()], components, layout: { regions: { header: region({ label: "Site header", blocks: { allow: ["Hero"] } }) } } })).toThrow('allows "Hero"');
    expect(() => defineConfig({ types: [fragmentType()], components, layout: { regions: { header: { label: "Site header" } as never } } })).toThrow("needs a component");
    expect(() => defineConfig({ types: [fragmentType()], components, pages: [page("x", { route: "/*path", allow: [], regions: ["aside"] })], layout })).toThrow('draws region "aside"');
  });

  test("the fragments are made and published once: a component region's with its one block at its defaults, a block region's empty; neither can be deleted", async () => {
    const { cms } = ctx;
    expect(await ensureRegions(cms, config)).toEqual(["region-header", "region-footer"]);
    expect(await ensureRegions(cms, config)).toEqual([]);
    expect(await cms.get("region-header", "published")).toMatchObject({ type: "fragment", data: { name: "Site header", blocks: [{ id: "header", type: "Bar", props: {} }], params: [] } });
    expect(await cms.get("region-footer", "published")).toMatchObject({ type: "fragment", data: { name: "Site footer", blocks: [], params: [] } });
    await expect(cms.delete("region-header")).rejects.toBeInstanceOf(RegionFragmentError);
    expect(await cms.get("region-header")).not.toBeNull();
  });

  test("REGION-1: a component region's fragment keeps exactly its one block, whatever is saved", async () => {
    const { cms } = ctx;
    const header = config.regions.get("header")!;
    for (const blocks of [[], [text("t", "Words")], [regionBlock(header), regionBlock(header)], [{ ...regionBlock(header), id: "other" }], [{ ...regionBlock(header), slots: { inside: [text("t", "Words")] } }]]) {
      await expect(cms.save("region-header", { name: "Site header", blocks, params: [] })).rejects.toThrow("one Bar block");
    }
    // A block region holds what is composed in it.
    await cms.save("region-footer", { name: "Site footer", blocks: [text("f1", "Footer")], params: [] });
    await cms.publish("region-footer");
  });
});

describe("LAYOUT-3 and LAYOUT-4: regions come with the page", () => {
  test("REGION-1: published blocks of every region the page type draws, a component region's fields and links resolved, in the one statement; a draft stays out", async () => {
    const { cms, log } = ctx;
    const home = await cms.create("landing", { title: "Home", path: "/", blocks: [text("p1", "Hello")] });
    await cms.publish(home);
    const about = await cms.create("landing", { title: "About", path: "/about", blocks: [] });
    await cms.publish(about);
    const bar = (tagline: string) => ({ ...regionBlock(config.regions.get("header")!), props: { tagline, links: [{ label: "About us", to: { type: "internal", ref: about } }, { label: "Elsewhere", to: { type: "external", url: "https://example.com/" } }], switch: false } });
    await cms.save("region-header", { name: "Site header", blocks: [bar("Masthead")], params: [] });
    await cms.publish("region-header");
    await cms.save("region-header", { name: "Site header", blocks: [bar("Masthead, unpublished")], params: [] });
    const other = await cms.create("bare", { title: "Bare", path: "/bare/one", blocks: [] });
    await cms.publish(other);
    log.reset();
    const result = await cms.fetchPage("/");
    expect(log.count).toBe(PAGE_READ_STEPS);
    expect(result.regions.header).toMatchObject([{ id: "region-header__header", type: "Bar", props: { tagline: "Masthead", switch: false, links: [{ label: "About us", to: { href: "/about" } }, { label: "Elsewhere", to: { href: "https://example.com/" } }] } }]);
    expect(result.regions.footer).toEqual([{ id: "region-footer__f1", type: "Text", props: { body: "Footer" } }]);
    // The header's link to a page makes the page depend on that page's address.
    expect(entriesOf(result.deps)).toContain(about);
    expect(result.deps).toEqual(expect.arrayContaining(["region-header", "region-footer"]));
    // A page type that leaves the footer out doesn't get it; a missing page gets every region.
    expect(Object.keys((await cms.fetchPage("/bare/one")).regions)).toEqual(["header"]);
    expect(Object.keys((await cms.fetchPage("/nowhere")).regions)).toEqual(["header", "footer"]);
  });

  test("publishing a region invalidates every page that draws it", async () => {
    const { cms } = ctx;
    const deps = (await cms.fetchPage("/")).deps;
    events.length = 0;
    await cms.publish("region-header");
    const tags = events.flatMap((event) => event.tags);
    expect(tags).toContain("region-header");
    expect(deps).toContain("region-header");
    expect((await cms.fetchPage("/")).regions.header![0]!.props.tagline).toBe("Masthead, unpublished");
  });
});

test("LAYOUT-2: an entry moves to a new id with its rows, versions, references and the fields that point at it", async () => {
  const { cms, db } = ctx;
  const old = await cms.create("fragment", { name: "Old footer", blocks: [text("f1", "Footer")], params: [] });
  await cms.publish(old);
  await cms.save(old, { name: "Old footer", blocks: [text("f1", "Footer, draft")], params: [] });
  const settingsId = await cms.create("siteSettings", { siteName: "Site", header: old });
  await cms.publish(settingsId);
  const versions = async (id: string) => (await db.query<{ n: number }>("select count(*)::int as n from cms_versions where entry_id = $1", [id])).rows[0]!.n;
  const before = await versions(old);
  await db.transaction(async (tx) => {
    for (const statement of moveEntriesSql([{ from: `select header from cms_t_site_settings where stage = 'published'`, type: "fragment", to: "region-footer" }], [["siteSettings", "header"]])) await tx.query(statement);
  });
  expect(await cms.get(old)).toBeNull();
  expect((await cms.get("region-footer", "published"))!.data.blocks).toEqual([text("f1", "Footer")]);
  expect((await cms.get("region-footer", "draft"))!.data.blocks).toEqual([text("f1", "Footer, draft")]);
  expect(await versions("region-footer")).toBe(before);
  expect((await cms.get(settingsId, "published"))!.data.header).toBe("region-footer");
  expect((await cms.whereUsed("region-footer")).map((usage) => usage.id)).toContain(settingsId);
});
