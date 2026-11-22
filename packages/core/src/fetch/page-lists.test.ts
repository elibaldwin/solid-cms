import { afterAll, beforeAll, expect, test } from "bun:test";
import { defineConfig } from "../config/define";
import { page } from "../schema/config";
import { f } from "../schema/fields";
import { comp, setup } from "../test/fixture";

// A list from the page's own fields: entries that have any of the page's tags (SHELL-7, the tag index).
const story = page("story", { route: "/stories/:slug", fields: { title: f.text({ required: true }), tags: f.array(f.text()) }, allow: [] });
const index = page("tagIndex", {
  route: "/tags/:slug",
  fields: { title: f.text({ required: true }), tag: f.array(f.text()) },
  allow: ["Tagged"],
  queries: {
    tagged: f.query("story", { select: { title: true }, where: { tags: { hasAny: { page: "tag" } } }, orderBy: { title: "asc" }, limit: 10 }),
    all: f.query("story", { select: { title: true }, where: { tags: { hasAll: { page: "tag" } } }, orderBy: { title: "asc" }, limit: 10 }),
  },
});
const config = defineConfig({ pages: [story, index], components: [comp("Tagged", { list: f.pageQuery("tagged") })] });

let ctx: Awaited<ReturnType<typeof setup>>;
beforeAll(async () => {
  ctx = await setup(config);
  for (const [title, tags] of [["Ebb", ["tides"]], ["Flow", ["tides", "moon"]], ["Gale", ["wind"]], ["Calm", null]] as const) {
    await ctx.cms.publish(await ctx.cms.create("story", { title, path: `/stories/${title.toLowerCase()}`, ...(tags ? { tags } : {}) }));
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
