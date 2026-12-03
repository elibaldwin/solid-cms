import { afterAll, beforeAll, expect, test } from "bun:test";
import { ConfigError, page } from "../schema/config";
import { defineConfig } from "../config/define";
import { f, type QueryList } from "../schema/fields";
import { type } from "../schema/types";
import { block, comp, setup } from "../test/fixture";
import { PAGE_READ_STEPS } from "../db/instrument";

const story = type("story", { title: f.text({ required: true }), dek: f.text(), body: f.richText(), byline: f.text(), words: f.number() });
const counter = type("counter", { total: f.number() });
const note = type("note", { title: f.text({ required: true }), summary: f.text() });
const components = [
  comp("Search", { stories: f.query(story, { select: { title: true }, orderBy: { title: "asc" }, limit: 20, search: { url: "q" } }) }),
  // SEARCH-2: one search over several types, best matches first.
  comp("SearchAll", { found: f.queryAny(["story", "note"], { select: { title: true }, limit: 20, search: { url: "q" } }) }),
  comp("SearchNeeded", { found: f.queryAny(["story", "note"], { select: { title: true }, limit: 20, search: { url: "q", needed: true } }) }),
];
const listing = page("listing", { route: "/*path", fields: { title: f.text({ required: true }) }, allow: components });
const config = defineConfig({ types: [story, counter, note], pages: [listing], components });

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
  await cms.publish(await cms.create("note", { title: "Sailing club notes", summary: "Where the club sails on Sundays" }));
  await cms.publish(await cms.create("note", { title: "Bake sale" }));
  await cms.publish(await cms.create("listing", { title: "Search", path: "/search", blocks: [block("Search")] }));
  await cms.publish(await cms.create("listing", { title: "Everything", path: "/everything", blocks: [block("SearchAll")] }));
  await cms.publish(await cms.create("listing", { title: "Needed", path: "/needed", blocks: [block("SearchNeeded")] }));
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
  expect(log.count).toBe(PAGE_READ_STEPS);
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

test("SEARCH-2: a query over several types searches each with the words from the address, best matches first, in one statement", async () => {
  const { cms, log } = ctx;
  const found = async (q?: string) => (await cms.fetchPage("/everything", { url: q === undefined ? {} : { q } })).page!.blocks[0]!.props.found as QueryList<{ title: string; type?: string }>;
  log.reset();
  const sailing = await found("sailing");
  expect(log.count).toBe(PAGE_READ_STEPS);
  // Two titles hold the word, one body does: the body's match ranks last.
  expect(sailing.items.map((item) => item.title).sort()).toEqual(["Ferry sailings cut for winter", "Harbor dredging starts", "Sailing club notes"]);
  expect(sailing.items.at(-1)!.title).toBe("Harbor dredging starts");
  expect(sailing.total).toBe(3);
  expect((await found("zeppelin")).total).toBe(0);
  // No words: everything published, of both types; unless the words are needed, when nothing.
  expect((await found()).total).toBe(5);
  const needed = async (q?: string) => ((await cms.fetchPage("/needed", { url: q === undefined ? {} : { q } })).page!.blocks[0]!.props.found as QueryList<unknown>).total;
  expect([await needed(), await needed("  "), await needed("sailing")]).toEqual([0, 0, 3]);
  const bad = [comp("Bad", { list: f.queryAny(["story", "counter"], { select: {}, selectByType: { story: { title: true }, counter: { total: true } }, limit: 5, search: { url: "q" } }) })];
  expect(() => defineConfig({ types: [story, counter], pages: [page("p", { route: "/*path", fields: {}, allow: bad })], components: bad })).toThrow('searches "counter", which has no text to search');
});
