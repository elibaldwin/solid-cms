import { afterAll, beforeAll, expect, test } from "bun:test";
import { defineConfig } from "../config/define";
import { page } from "../schema/config";
import { f } from "../schema/fields";
import { type } from "../schema/types";
import { comp, listed, reaches, setup } from "../test/fixture";
import { PAGE_READ_STEPS } from "../db/instrument";

// NEEDS-2: what a real site's pages ask of queries, shaped like the import's busiest cases.
const geo = type("geo", { name: f.text({ required: true }), type: f.text(), slug: f.text() });
const question = type("question", { question: f.text({ required: true }) });
const category = type("category", { name: f.text({ required: true }) });
const answerCard = comp("AnswerCard", { answerPage: f.ref("answerPage", { select: { path: true } }) });
const reader = comp("SiblingPicker", { siblings: f.pageQuery("siblings"), top: f.pageQuery("top") });
const tagged = comp("TaggedList", {
  tags: f.array(f.text()),
  anyTags: f.array(f.text()),
  categories: f.refs("category", { select: { name: true } }),
  results: f.query("answerPage", {
    select: { title: true },
    where: { categoryTags: { hasAll: { prop: "tags" } }, $or: [{ category: { in: { prop: "categories" } } }, { secondaryCategory: { in: { prop: "categories" } } }] },
    orderBy: { title: "asc" },
    limit: 10,
  }),
  anyResults: f.query("answerPage", { select: { title: true }, where: { categoryTags: { hasAny: { prop: "anyTags" } } }, orderBy: { title: "asc" }, limit: 10 }),
});
const guidePage = page("guidePage", {
  route: "/guides/*path",
  fields: { title: f.text({ required: true }) },
  allow: ["AnswerCard"],
});
const answerPage = page("answerPage", {
  route: "/answers/*path",
  fields: {
    title: f.text({ required: true }),
    question: f.ref("question", { select: { question: true } }),
    geoLocation: f.ref("geo", { select: { name: true, type: true } }),
    category: f.ref("category", { select: { name: true } }),
    secondaryCategory: f.ref("category", { select: { name: true } }),
    categoryTags: f.array(f.text()),
  },
  allow: ["SiblingPicker", "TaggedList"],
  queries: {
    // Answer pages with this page's question, but not this page: the locations to pick from.
    siblings: f.query("answerPage", { select: { path: true, geoLocation: { name: true } }, where: { question: { page: "question" }, id: { ne: { page: "id" } } }, orderBy: { path: "asc" }, limit: 50 }),
    // Of those, the ones in the metro areas or counties a site lists: in, or, and conditions through a reference.
    top: f.query("answerPage", {
      select: { path: true },
      where: { question: { page: "question" }, $or: [{ "geoLocation.type": "metro", "geoLocation.slug": { in: ["austin", "boise"] } }, { "geoLocation.type": "county", "geoLocation.name": { in: ["Ada County"] } }] },
      orderBy: { path: "asc" },
      limit: 20,
    }),
    // Guides with an answer card for an answer page of this question: a reverse filter two hops out, and a count by component.
    parents: f.query("guidePage", {
      select: { title: true, cards: { $count: { components: ["AnswerCard"] } } },
      where: { $references: { type: "answerPage", components: ["AnswerCard"], where: { question: { page: "question" } } } },
      orderBy: { title: "asc" },
      limit: 10,
    }),
  },
});
const config = defineConfig({ types: [geo, question, category], pages: [answerPage, guidePage], components: [answerCard, reader, tagged] });

let ctx: Awaited<ReturnType<typeof setup>>;
beforeAll(async () => {
  ctx = await setup(config);
  const make = async (type: string, id: string, data: Record<string, unknown>) => {
    await ctx.cms.create(type, data, { id });
    await ctx.cms.publish(id);
  };
  await make("question", "q-rain", { question: "How much rain?" });
  await make("question", "q-snow", { question: "How much snow?" });
  await make("category", "c-weather", { name: "Weather" });
  await make("category", "c-water", { name: "Water" });
  await make("geo", "g-austin", { name: "Austin", type: "metro", slug: "austin" });
  await make("geo", "g-ada", { name: "Ada County", type: "county", slug: "ada" });
  await make("geo", "g-elsewhere", { name: "Elsewhere", type: "metro", slug: "elsewhere" });
  const answer = (id: string, path: string, data: Record<string, unknown>) => make("answerPage", id, { title: id, path, blocks: [], ...data });
  await answer("a-austin", "/answers/rain/austin", { question: "q-rain", geoLocation: "g-austin", category: "c-weather", categoryTags: ["rain", "climate"] });
  await answer("a-ada", "/answers/rain/ada", { question: "q-rain", geoLocation: "g-ada", secondaryCategory: "c-water", categoryTags: ["rain"] });
  await answer("a-elsewhere", "/answers/rain/elsewhere", { question: "q-rain", geoLocation: "g-elsewhere", category: "c-water", categoryTags: ["climate", "rain", "heat"] });
  await answer("a-snow", "/answers/snow/austin", { question: "q-snow", geoLocation: "g-austin", categoryTags: ["snow"] });
  await make("guidePage", "guide-rain", { title: "Rain guide", path: "/guides/rain", blocks: [{ id: "c1", type: "AnswerCard", props: { answerPage: "a-ada" } }, { id: "c2", type: "AnswerCard", props: { answerPage: "a-snow" } }] });
  await make("guidePage", "guide-snow", { title: "Snow guide", path: "/guides/snow", blocks: [{ id: "c3", type: "AnswerCard", props: { answerPage: "a-snow" } }] });
  // The page read below, with blocks reading the page's queries and a query of their own.
  await ctx.cms.save("a-austin", {
    title: "a-austin",
    path: "/answers/rain/austin",
    question: "q-rain",
    geoLocation: "g-austin",
    category: "c-weather",
    categoryTags: ["rain", "climate"],
    blocks: [
      { id: "p1", type: "SiblingPicker", props: {} },
      { id: "p2", type: "SiblingPicker", props: {} },
      { id: "t1", type: "TaggedList", props: { tags: ["rain", "climate"], anyTags: ["heat", "snow"], categories: ["c-water"] } },
    ],
  });
  await ctx.cms.publish("a-austin");
});
afterAll(() => ctx.raw.close());

test("NEEDS-2: a page type's queries, in, or, conditions through a reference, a two-hop reverse filter, a count by component and list conditions, in one statement", async () => {
  ctx.log.reset();
  const { page, deps } = await ctx.cms.fetchPage("/answers/rain/austin");
  expect(ctx.log.count).toBe(PAGE_READ_STEPS);
  const titles = (list: unknown, key = "path") => (list as { items: Record<string, unknown>[] }).items.map((item) => item[key]);
  // Page-level: each runs once, and every block that reads it gets the same result.
  expect(titles(page?.queries?.siblings)).toEqual(["/answers/rain/ada", "/answers/rain/elsewhere"]);
  const siblings = page!.queries!.siblings as { items: { geoLocation: unknown }[] };
  expect(siblings.items[0]!.geoLocation).toMatchObject({ name: "Ada County" });
  expect(titles(page?.queries?.top)).toEqual(["/answers/rain/ada", "/answers/rain/austin"]);
  expect(page?.queries?.parents?.items).toEqual([{ id: "guide-rain", type: "guidePage", title: "Rain guide", cards: 2 }]);
  expect(page?.blocks[0]!.props.siblings).toEqual(page?.queries?.siblings);
  expect(page?.blocks[1]!.props.top).toEqual(page?.queries?.top);
  // A block's own query: every tag of a list, and a category among several on either of two fields.
  expect(titles(page?.blocks[2]!.props.results, "title")).toEqual(["a-elsewhere"]);
  expect(titles(page?.blocks[2]!.props.anyResults, "title")).toEqual(["a-elsewhere", "a-snow"]);
  // A list filtered by a value is tagged by it (DEPS-2).
  expect(listed(deps, "q-rain")).toBe(true);
  // What the queries read through references and reverse lookups changes the page too: a sibling's place, a guide.
  for (const [id, change] of [["g-ada", { name: "Ada County, ID" }], ["guide-rain", { title: "Rain, a guide" }]] as const) {
    const was = (await ctx.cms.get(id))!.data;
    const tags: string[] = [];
    const stop = ctx.cms.onInvalidate((event) => void tags.push(...event.tags));
    await ctx.cms.save(id, { ...was, ...change });
    await ctx.cms.publish(id);
    stop();
    expect(reaches(deps, tags)).toBe(true);
    await ctx.cms.save(id, was);
    await ctx.cms.publish(id);
  }
});

test("NEEDS-2: a list condition left empty doesn't filter, and mistakes are refused when the config loads", async () => {
  const austin = await ctx.cms.get("a-austin");
  await ctx.cms.save("a-austin", { ...austin!.data, blocks: [{ id: "t1", type: "TaggedList", props: {} }] });
  await ctx.cms.publish("a-austin");
  const fetched = await ctx.cms.fetchPage("/answers/rain/austin");
  const results = fetched.page!.blocks[0]!.props.results as { total: number };
  expect(results.total).toBe(4);
  const bad = (where: Record<string, unknown>) => () => defineConfig({ types: [geo, question, category], pages: [page("x", { route: "/*path", allow: [], fields: { geo: f.ref("geo", { select: { name: true } }), tags: f.array(f.text()) }, queries: { q: f.query("x", { select: { path: true }, where: where as never, limit: 1 }) } })], components: [] });
  expect(bad({ tags: { in: ["a"] } })).toThrow('filters the list "tags": use { hasAny: … } or { hasAll: … }');
  expect(bad({ geo: { in: "a" } })).toThrow("isn't a list, a list prop, a list field of the page or a parameter of the address");
  expect(bad({ "path.name": "a" })).toThrow('filters through "path", which is not a reference to one type');
  expect(bad({ $references: { type: "nothing" } })).toThrow('reads unknown type "nothing"');
  expect(bad({ path: { prop: "a" } })).toThrow("which a page's query can't read");
});
