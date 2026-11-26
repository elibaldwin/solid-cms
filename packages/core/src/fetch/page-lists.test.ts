import { afterAll, beforeAll, expect, test } from "bun:test";
import { defineConfig } from "../config/define";
import { page } from "../schema/config";
import { f } from "../schema/fields";
import { comp, setup } from "../test/fixture";

// A list from the page's own fields: entries that have any of the page's tags (SHELL-7, the tag index).
const story = page("story", { route: "/stories/:slug", fields: { title: f.text({ required: true }), tags: f.array(f.text()), picture: f.image() }, allow: [] });
const index = page("tagIndex", {
  route: "/tags/:slug",
  fields: { title: f.text({ required: true }), tag: f.array(f.text()) },
  allow: ["Tagged"],
  queries: {
    tagged: f.query("story", { select: { title: true }, where: { tags: { hasAny: { page: "tag" } } }, orderBy: { title: "asc" }, limit: 10 }),
    all: f.query("story", { select: { title: true }, where: { tags: { hasAll: { page: "tag" } } }, orderBy: { title: "asc" }, limit: 10 }),
    // LIST-1: narrowed by a tag in the address, as a topic listing's filter is.
    narrowed: f.query("story", { select: { title: true }, where: { tags: { hasAny: { url: "filter" } } }, orderBy: { title: "asc" }, limit: 10 }),
    // LIST-1: a listing's "load more", whose page N holds pages 1 to N.
    more: f.query("story", { select: { title: true }, orderBy: { title: "asc" }, limit: 1, page: { url: "page", more: true } }),
    pictured: f.query("story", { select: { title: true, picture: true }, where: { title: "Ebb" }, limit: 1 }),
  },
});
const config = defineConfig({ pages: [story, index], components: [comp("Tagged", { list: f.pageQuery("tagged") })] });

let ctx: Awaited<ReturnType<typeof setup>>;
beforeAll(async () => {
  ctx = await setup(config);
  await ctx.cms.publish(await ctx.cms.create("asset", { url: "/media/a1/ship.webp", mime: "image/webp", filename: "ship.webp", size: 1, storageKey: "a1/ship.webp", width: 10, height: 5 }, { id: "a1" }));
  for (const [title, tags] of [["Ebb", ["tides"]], ["Flow", ["tides", "moon"]], ["Gale", ["wind"]], ["Calm", null]] as const) {
    await ctx.cms.publish(await ctx.cms.create("story", { title, path: `/stories/${title.toLowerCase()}`, ...(tags ? { tags } : {}), ...(title === "Ebb" ? { picture: { asset: "a1" } } : {}) }));
  }
  for (const [slug, tag] of [["tides", ["tides"]], ["both", ["tides", "moon"]], ["none", []]] as const) {
    await ctx.cms.publish(await ctx.cms.create("tagIndex", { title: slug, path: `/tags/${slug}`, tag }));
  }
});
afterAll(() => ctx.raw.close());

const titles = async (path: string, query: string) => ((await ctx.cms.fetchPage(path)).page!.queries![query] as { items: { title: string }[] }).items.map((item) => item.title);

test("SHELL-7: a query filters by a list field of the page, in one read, and a page with nothing in it lists nothing", async () => {
  ctx.log.reset();
  expect(await titles("/tags/tides", "tagged")).toEqual(["Ebb", "Flow"]);
  expect(ctx.log.count).toBe(1);
  expect(await titles("/tags/both", "tagged")).toEqual(["Ebb", "Flow"]);
  expect(await titles("/tags/both", "all")).toEqual(["Flow"]);
  expect(await titles("/tags/none", "tagged")).toEqual([]);
});

test("LIST-1: a list condition can take its value from the address, and an address without it doesn't filter", async () => {
  const narrowed = async (url: Record<string, string>) => ((await ctx.cms.fetchPage("/tags/none", { url })).page!.queries!.narrowed as { items: { title: string }[]; params?: Record<string, string> });
  expect((await narrowed({ filter: "moon" })).items.map((item) => item.title)).toEqual(["Flow"]);
  expect((await narrowed({ filter: "tides" })).items.map((item) => item.title)).toEqual(["Ebb", "Flow"]);
  expect((await narrowed({ filter: "tides" })).params).toEqual({ filter: "tides" });
  expect((await narrowed({})).items.map((item) => item.title)).toEqual(["Calm", "Ebb", "Flow", "Gale"]);
  expect((await narrowed({ filter: "" })).items).toHaveLength(4);
  expect((await narrowed({ filter: "nothing" })).items).toEqual([]);
});

test("LIST-1: a list whose pages add up holds every item up to the page asked for", async () => {
  const more = async (page?: string) => (await ctx.cms.fetchPage("/tags/none", { url: page ? { page } : {} })).page!.queries!.more as { items: { title: string }[]; page: number; pages: number; params?: Record<string, string> };
  expect((await more()).items.map((item) => item.title)).toEqual(["Calm"]);
  const second = await more("2");
  expect(second.items.map((item) => item.title)).toEqual(["Calm", "Ebb"]);
  expect([second.page, second.pages, second.params]).toEqual([2, 4, { page: "2" }]);
  expect((await more("9")).items).toHaveLength(4);
});

test("LIST-1, SHELL-7: an image a page type's own query selects is the asset itself, on a page no block reads it from", async () => {
  const { page: fetched } = await ctx.cms.fetchPage("/tags/none");
  const [item] = (fetched!.queries!.pictured as { items: { title: string; picture?: { asset?: { id: string; url: string } } }[] }).items;
  expect(item).toMatchObject({ title: "Ebb", picture: { asset: { id: "a1", url: "/media/a1/ship.webp", width: 10 } } });
});
