import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { defineConfig } from "../config/define";
import type { InvalidationEvent } from "../cache/invalidation";
import { moveEntriesSql } from "../migrate/move";
import { ConfigError, page, region, regionFragmentId } from "../schema/config";
import { f } from "../schema/fields";
import { fragmentType, type } from "../schema/types";
import { ensureRegions, RegionFragmentError } from "../server";
import { comp, setup } from "../test/fixture";

const components = [comp("Text", { body: f.text({ required: true }) })];
const settings = type("siteSettings", { siteName: f.text({ required: true }), header: f.ref("fragment", { select: { name: true } }) }, { singleton: true });
const landing = page("landing", { route: "/*path", fields: { title: f.text({ required: true }) }, allow: components });
const bare = page("bare", { route: "/bare/:slug", fields: { title: f.text({ required: true }) }, allow: components, regions: ["header"] });
const layout = { regions: { header: region({ label: "Site header" }), footer: region({ label: "Site footer" }) } };
const config = defineConfig({ types: [fragmentType(), settings], pages: [landing, bare], components, layout });
const text = (id: string, body: string) => ({ id, type: "Text", props: { body } });

let ctx: Awaited<ReturnType<typeof setup>>;
const events: InvalidationEvent[] = [];
beforeAll(async () => {
  ctx = await setup(config);
  ctx.cms.onInvalidate((event) => void events.push(event));
});
afterAll(() => ctx.db.close());

describe("LAYOUT-1: regions in the config", () => {
  test("each region is one fragment, with an id from its name", () => {
    expect([...config.regions.values()]).toEqual([
      { name: "header", label: "Site header", fragment: "region-header" },
      { name: "footer", label: "Site footer", fragment: "region-footer" },
    ]);
    expect(regionFragmentId("header")).toBe("region-header");
  });

  test("names are checked, a fragment type is needed, and a page type names only regions there are", () => {
    expect(() => defineConfig({ types: [fragmentType()], layout: { regions: { "Site Header": region({ label: "Site header" }) } } })).toThrow(ConfigError);
    expect(() => defineConfig({ types: [], layout: { regions: { header: region({ label: "Site header" }) } } })).toThrow("fragmentType()");
    expect(() => defineConfig({ types: [fragmentType()], pages: [page("x", { route: "/*path", allow: [], regions: ["aside"] })], layout })).toThrow('draws region "aside"');
  });

  test("the fragments are made empty and published, once; they can't be deleted", async () => {
    const { cms } = ctx;
    expect(await ensureRegions(cms, config)).toEqual(["region-header", "region-footer"]);
    expect(await ensureRegions(cms, config)).toEqual([]);
    const header = await cms.get("region-header", "published");
    expect(header).toMatchObject({ type: "fragment", data: { name: "Site header", blocks: [], params: [] } });
    await expect(cms.delete("region-header")).rejects.toBeInstanceOf(RegionFragmentError);
    expect(await cms.get("region-header")).not.toBeNull();
  });
});

describe("LAYOUT-3 and LAYOUT-4: regions come with the page", () => {
  test("published blocks of every region the page type draws, in the one statement; a draft stays out", async () => {
    const { cms, log } = ctx;
    await cms.save("region-header", { name: "Site header", blocks: [text("h1", "Masthead")], params: [] });
    await cms.publish("region-header");
    await cms.save("region-header", { name: "Site header", blocks: [text("h1", "Masthead, unpublished")], params: [] });
    const home = await cms.create("landing", { title: "Home", path: "/", blocks: [text("p1", "Hello")] });
    await cms.publish(home);
    const other = await cms.create("bare", { title: "Bare", path: "/bare/one", blocks: [] });
    await cms.publish(other);
    log.reset();
    const result = await cms.fetchPage("/");
    expect(log.count).toBe(1);
    expect(result.regions.header).toEqual([{ id: "region-header__h1", type: "Text", props: { body: "Masthead" } }]);
    expect(result.regions.footer).toEqual([]);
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
    expect((await cms.fetchPage("/")).regions.header![0]!.props.body).toBe("Masthead, unpublished");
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
