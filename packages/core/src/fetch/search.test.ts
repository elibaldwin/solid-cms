import { afterAll, beforeAll, expect, test } from "bun:test";
import { ConfigError, page } from "../schema/config";
import { defineConfig } from "../config/define";
import { f, type QueryList } from "../schema/fields";
import { type } from "../schema/types";
import { block, comp, setup } from "../test/fixture";

const story = type("story", { title: f.text({ required: true }), dek: f.text(), body: f.richText(), byline: f.text(), words: f.number() });
const counter = type("counter", { total: f.number() });
const components = [comp("Search", { stories: f.query(story, { select: { title: true }, orderBy: { title: "asc" }, limit: 20, search: { url: "q" } }) })];
const listing = page("listing", { route: "/*path", fields: { title: f.text({ required: true }) }, allow: components });
const config = defineConfig({ types: [story, counter], pages: [listing], components });

let ctx: Awaited<ReturnType<typeof setup>>;
const paragraph = (text: string) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] });
const titles = (rows: Record<string, unknown>[]) => rows.map((row) => row.title);

beforeAll(async () => {
  ctx = await setup(config);
  const { cms } = ctx;
  const stories = [
    { title: "Ferry sailings cut for winter", dek: "Four crossings a day from December", body: paragraph("The island ferry will sail less often.") },
    { title: "Harbor dredging starts", dek: "The east channel stays open", body: paragraph("Boats sailing in the harbor use the east channel while the dredger works.") },
    { title: "Lighthouse keeper retires", dek: "Forty years at the point", body: paragraph("She kept the light through three storms and a ferry strike.") },
  ];
  for (const each of stories) await cms.publish(await cms.create("story", each));
  await cms.create("story", { title: "Draft about the ferry timetable" });
  await cms.publish(await cms.create("listing", { title: "Search", path: "/search", blocks: [block("Search")] }));
});
afterAll(() => ctx.raw.close());

test("PG-7: find searches every text field and rich text, stemmed, best matches first", async () => {
  const { cms } = ctx;
  // "sailing" finds "sailings" and "sail"; the story with the word in its title ranks above one with it in its body.
  expect(titles(await cms.find("story", { search: "sailing" }))).toEqual(["Ferry sailings cut for winter", "Harbor dredging starts"]);
  // Rich text counts: "storms" is only in a body.
  expect(titles(await cms.find("story", { search: "storm" }))).toEqual(["Lighthouse keeper retires"]);
  // A web search box's syntax: a phrase, and a word to leave out.
  expect(titles(await cms.find("story", { search: '"east channel"' }))).toEqual(["Harbor dredging starts"]);
  expect(titles(await cms.find("story", { search: "ferry -strike" }))).toEqual(["Ferry sailings cut for winter"]);
  // An explicit order wins over relevance; counting and paging use the same filter.
  expect(titles(await cms.find("story", { search: "ferry", orderBy: { title: "asc" } }))).toEqual(["Ferry sailings cut for winter", "Lighthouse keeper retires"]);
  expect(await cms.count("story", { search: "ferry" })).toBe(2);
  expect(await cms.count("story", { search: "ferry", stage: "draft" })).toBe(3);
  // Blank is no filter; a type without text has nothing to search.
  expect(await cms.count("story", { search: "  " })).toBe(3);
  await expect(cms.find("counter", { search: "anything" })).rejects.toThrow("no text to search");
});

test("PG-7: a query prop searches with words from the address, in the page's one statement", async () => {
  const { cms, log } = ctx;
  log.reset();
  const found = await cms.fetchPage("/search", { url: { q: "harbour OR harbor" } });
  expect(log.count).toBe(1);
  const list = found.page!.blocks[0]!.props.stories as QueryList<{ title: string }>;
  expect(list.items.map((item) => item.title)).toEqual(["Harbor dredging starts"]);
  expect(list.params).toEqual({ q: "harbour OR harbor" });
  // No words, every story; words that match nothing, none.
  expect(((await cms.fetchPage("/search")).page!.blocks[0]!.props.stories as QueryList<unknown>).total).toBe(3);
  expect(((await cms.fetchPage("/search", { url: { q: "zeppelin" } })).page!.blocks[0]!.props.stories as QueryList<unknown>).total).toBe(0);
  // A query can only search a type that has text.
  const bad = [comp("Bad", { list: f.query(counter, { select: { total: true }, limit: 5, search: { url: "q" } }) })];
  expect(() => defineConfig({ types: [counter], pages: [page("p", { route: "/*path", fields: {}, allow: bad })], components: bad })).toThrow(ConfigError);
});
