import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { defineConfig } from "../config/define";
import { page } from "../schema/config";
import { f } from "../schema/fields";
import { decodeFilter, encodeFilter, listColumns, type Filter, type FilterCondition } from "../schema/filter";
import { type } from "../schema/types";
import { setup } from "../test/fixture";
import type { BrowseOptions } from "./browse";

const maker = type("maker", { name: f.text({ required: true }) });
const tool = type("tool", {
  name: f.text({ required: true }),
  note: f.text(),
  price: f.number(),
  inStock: f.boolean(),
  madeOn: f.date(),
  checkedAt: f.datetime(),
  size: f.select(["s", "m", "l"]),
  colors: f.multiSelect(["red", "blue"]),
  maker: f.ref(maker, { select: { name: true } }),
  makers: f.refs(maker, { select: { name: true } }),
  body: f.richText(),
});
// A kit holds tools: what refers to a tool that refers to a maker.
const kit = type("kit", { name: f.text({ required: true }), tools: f.refs(tool, { select: { name: true } }) });
const config = defineConfig<null>({
  types: [maker, tool, kit],
  components: [],
  pages: [page("guide", { route: "/*path", allow: [], fields: { title: f.text({ required: true }) } }), page("story", { route: "/stories/*path", allow: [], fields: { title: f.text({ required: true }), lede: f.text() } })],
});

let ctx: Awaited<ReturnType<typeof setup>>;
const ids: Record<string, string> = {};
beforeAll(async () => {
  ctx = await setup(config);
  const { cms } = ctx;
  ids.acme = await cms.create("maker", { name: "Acme" });
  ids.bolt = await cms.create("maker", { name: "Bolt & Co" });
  for (const id of [ids.acme, ids.bolt]) await cms.publish(id);
  const tools: [string, Record<string, unknown>][] = [
    ["hammer", { name: "Hammer", note: "Claw", price: 12, inStock: true, madeOn: "2024-01-10", checkedAt: "2024-03-01T10:00:00Z", size: "m", colors: ["red"], maker: ids.acme, makers: [ids.acme, ids.bolt] }],
    ["saw", { name: "Saw 100%", price: 30, inStock: false, madeOn: "2024-02-01", size: "l", colors: ["blue"], maker: ids.bolt, makers: [ids.bolt] }],
    ["drill", { name: "Drill", note: "", price: 80, madeOn: "2023-12-31", checkedAt: "2024-03-02T23:30:00Z", size: "s", colors: ["red", "blue"] }],
    ["level", { name: "Level", note: "Spirit", price: 5 }],
  ];
  for (const [key, data] of tools) ids[key] = await cms.create("tool", data);
  // The hammer published as it is; the saw published, then changed; the drill and the level never published.
  await cms.publish(ids.hammer!);
  await cms.publish(ids.saw!);
  await cms.save(ids.saw!, { name: "Saw 100%", price: 32, inStock: false, madeOn: "2024-02-01", size: "l", colors: ["blue"], maker: ids.bolt, makers: [ids.bolt] });
  for (const [key, kind, data] of [
    ["home", "guide", { title: "Home", path: "/" }],
    ["about", "guide", { title: "About", path: "/about" }],
    ["team", "guide", { title: "Team", path: "/about/team" }],
    ["stories", "guide", { title: "Stories", path: "/stories" }],
    ["first", "story", { title: "First story", path: "/stories/first", lede: "Hello" }],
    ["deep", "story", { title: "Deep story", path: "/stories/first/deep" }],
    ["aboutx", "guide", { title: "About the X", path: "/about-x" }],
  ] as const)
    ids[key] = await ctx.cms.create(kind, data);
});
afterAll(() => ctx.raw.close());

const names = async (filter: Filter | FilterCondition, more: Partial<BrowseOptions> = {}) =>
  (await ctx.cms.browse({ types: ["tool"], filter: "items" in filter ? filter : { match: "all", items: [filter] }, select: ["name"], sort: { column: "name", direction: "asc" }, limit: 50, offset: 0, ...more })).rows.map((row) => row.values.name);

describe("FILTER-1: a condition is a column, a comparison and a value", () => {
  test("FILTER-1: text and address: contains, is, starts with, is empty", async () => {
    expect(await names({ column: "name", op: "contains", value: "100%" })).toEqual(["Saw 100%"]);
    expect(await names({ column: "name", op: "contains", value: "R" })).toEqual(["Drill", "Hammer"]);
    expect(await names({ column: "name", op: "is", value: "Level" })).toEqual(["Level"]);
    expect(await names({ column: "name", op: "startsWith", value: "s" })).toEqual(["Saw 100%"]);
    expect(await names({ column: "note", op: "empty" })).toEqual(["Drill", "Saw 100%"]);
  });

  test("FILTER-1: number and date: is, before or below, after or above, between, is empty", async () => {
    expect(await names({ column: "price", op: "is", value: 12 })).toEqual(["Hammer"]);
    expect(await names({ column: "price", op: "before", value: 12 })).toEqual(["Level"]);
    expect(await names({ column: "price", op: "after", value: 30 })).toEqual(["Drill", "Saw 100%"]);
    expect(await names({ column: "price", op: "between", value: 5, to: 12 })).toEqual(["Hammer", "Level"]);
    expect(await names({ column: "madeOn", op: "before", value: "2024-01-10" })).toEqual(["Drill"]);
    expect(await names({ column: "madeOn", op: "between", value: "2024-01-10", to: "2024-02-01" })).toEqual(["Hammer", "Saw 100%"]);
    expect(await names({ column: "madeOn", op: "empty" })).toEqual(["Level"]);
    // A time by its day: "is" is any time that day, "after" from the next.
    expect(await names({ column: "checkedAt", op: "is", value: "2024-03-01" })).toEqual(["Hammer"]);
    expect(await names({ column: "checkedAt", op: "after", value: "2024-03-01" })).toEqual(["Drill"]);
  });

  test("FILTER-1: yes or no, a choice from a list, a reference", async () => {
    expect(await names({ column: "inStock", op: "is", value: true })).toEqual(["Hammer"]);
    expect(await names({ column: "inStock", op: "is", value: false })).toEqual(["Drill", "Level", "Saw 100%"]);
    expect(await names({ column: "size", op: "anyOf", value: ["s", "l"] })).toEqual(["Drill", "Saw 100%"]);
    expect(await names({ column: "colors", op: "anyOf", value: ["blue"] })).toEqual(["Drill", "Saw 100%"]);
    expect(await names({ column: "maker", op: "anyOf", value: [ids.acme!] })).toEqual(["Hammer"]);
    expect(await names({ column: "maker", op: "empty" })).toEqual(["Drill", "Level"]);
    expect(await names({ column: "makers", op: "anyOf", value: [ids.bolt!] })).toEqual(["Hammer", "Saw 100%"]);
    expect(await names({ column: "makers", op: "empty" })).toEqual(["Drill", "Level"]);
  });

  test("FILTER-1: what every entry has: status, when it was last changed and when it was published", async () => {
    expect(await names({ column: "$status", op: "anyOf", value: ["draft"] })).toEqual(["Drill", "Level"]);
    expect(await names({ column: "$status", op: "anyOf", value: ["published"] })).toEqual(["Hammer"]);
    expect(await names({ column: "$status", op: "anyOf", value: ["changed"] })).toEqual(["Saw 100%"]);
    const today = new Date().toISOString().slice(0, 10);
    expect(await names({ column: "$updatedAt", op: "after", value: "2000-01-01" })).toHaveLength(4);
    expect(await names({ column: "$publishedAt", op: "empty" })).toEqual(["Drill", "Level"]);
    expect((await names({ column: "$publishedAt", op: "before", value: "2000-01-01" })).length + (await names({ column: "$publishedAt", op: "between", value: "2000-01-01", to: today })).length).toBeGreaterThanOrEqual(2);
  });

  test("FILTER-1: rich text isn't a column, and a condition on one that isn't there is left out and named", async () => {
    const result = await ctx.cms.browse({ types: ["tool"], filter: { match: "all", items: [{ column: "body", op: "contains", value: "x" }, { column: "gone", op: "is", value: "y" }, { column: "price", op: "contains", value: "1" }] }, limit: 10, offset: 0 });
    expect(result.total).toBe(4);
    expect(result.dropped).toEqual(["body contains x", "gone is y", "price contains 1"]);
  });
});

test("FILTER-2: conditions combine with all of and any of, one level down", async () => {
  // A and (B or C)
  expect(await names({ match: "all", items: [{ column: "price", op: "after", value: 10 }, { match: "any", items: [{ column: "size", op: "anyOf", value: ["s"] }, { column: "note", op: "is", value: "Claw" }] }] })).toEqual(["Drill", "Hammer"]);
  // (A and B) or C
  expect(await names({ match: "any", items: [{ match: "all", items: [{ column: "price", op: "after", value: 10 }, { column: "inStock", op: "is", value: true }] }, { column: "name", op: "is", value: "Level" }] })).toEqual(["Hammer", "Level"]);
  // Deeper isn't offered: a group in a group is left out.
  const deep = await ctx.cms.browse({ types: ["tool"], filter: { match: "all", items: [{ match: "any", items: [{ match: "all", items: [{ column: "name", op: "is", value: "Level" }] }] }] }, limit: 10, offset: 0 });
  expect([deep.total, deep.dropped]).toEqual([4, ["a group inside a group"]]);
});

test("FILTER-3: the server filters, counts what matches, then sorts and pages", async () => {
  const filter: Filter = { match: "all", items: [{ column: "price", op: "after", value: 10 }] };
  const first = await ctx.cms.browse({ types: ["tool"], filter, select: ["name"], sort: { column: "price", direction: "desc" }, limit: 2, offset: 0 });
  const second = await ctx.cms.browse({ types: ["tool"], filter, select: ["name"], sort: { column: "price", direction: "desc" }, limit: 2, offset: 2 });
  expect([first.total, first.rows.map((row) => row.values.name), second.rows.map((row) => row.values.name)]).toEqual([3, ["Drill", "Saw 100%"], ["Hammer"]]);
  expect(first.rows.map((row) => [row.published, row.draft])).toEqual([
    [false, true],
    [true, true],
  ]);
  // The words of the search, in the type's text.
  expect((await ctx.cms.browse({ types: ["tool"], search: "spirit", select: ["name"], limit: 10, offset: 0 })).rows.map((row) => row.values.name)).toEqual(["Level"]);
});

test("FILTER-3 and FILTER-4: every page in one list, across page types, in the tree's order, filtered by type like any other column", async () => {
  const pages = (more: Partial<BrowseOptions> = {}) => ctx.cms.browse({ types: ["guide", "story"], pages: true, select: ["title", "path"], searchFields: ["title", "path"], sort: { column: "tree" }, limit: 50, offset: 0, ...more });
  const all = await pages();
  expect(all.rows.map((row) => [row.values.path, row.depth])).toEqual([
    ["/", 0],
    ["/about", 0],
    ["/about/team", 1],
    ["/about-x", 0],
    ["/stories", 0],
    ["/stories/first", 1],
    ["/stories/first/deep", 2],
  ]);
  const stories = await pages({ filter: { match: "all", items: [{ column: "$type", op: "anyOf", value: ["story"] }] } });
  expect([stories.total, stories.rows.map((row) => [row.type, row.depth])]).toEqual([
    2,
    [
      ["story", 1],
      ["story", 2],
    ],
  ]);
  expect((await pages({ search: "about" })).rows.map((row) => row.values.title)).toEqual(["About", "Team", "About the X"]);
  // A field only some page types have isn't a column of the list of every page.
  expect((await pages({ filter: { match: "all", items: [{ column: "lede", op: "is", value: "Hello" }] } })).dropped).toEqual(["lede is Hello"]);
  expect((await pages({ filter: { match: "all", items: [{ column: "path", op: "startsWith", value: "/stories/" }] }, sort: { column: "title", direction: "asc" } })).rows.map((row) => row.values.title)).toEqual(["Deep story", "First story"]);
});

describe("REF: what refers to what, from the reference index", () => {
  const relation = (column: string, value: string[]): FilterCondition => ({ column, op: "anyOf", value });
  const of = async (type: string, filter: FilterCondition) =>
    (await ctx.cms.browse({ types: [type], filter: { match: "all", items: [filter] }, select: ["name"], sort: { column: "name", direction: "asc" }, limit: 50, offset: 0 })).rows.map((row) => row.values.name);

  test("REF-1: entries that use a chosen one, in any field and in their draft or their published version", async () => {
    expect(await of("tool", relation("$uses", [ids.acme!]))).toEqual(["Hammer"]);
    expect(await of("tool", relation("$uses", [ids.bolt!]))).toEqual(["Hammer", "Saw 100%"]);
    expect(await of("tool", relation("$uses", [ids.acme!, ids.bolt!]))).toEqual(["Hammer", "Saw 100%"]);
    // A wrench whose published version names Acme and whose draft no longer does still uses it: the site shows it.
    ids.wrench = await ctx.cms.create("tool", { name: "Wrench", maker: ids.acme });
    await ctx.cms.publish(ids.wrench);
    await ctx.cms.save(ids.wrench, { name: "Wrench" });
    expect(await of("tool", relation("$uses", [ids.acme!]))).toEqual(["Hammer", "Wrench"]);
    // Combined with any other condition, and counted.
    const counted = await ctx.cms.browse({ types: ["tool"], filter: { match: "all", items: [relation("$uses", [ids.acme!]), { column: "price", op: "is", value: 12 }] }, select: ["name"], limit: 1, offset: 0 });
    expect(counted.total).toBe(1);
  });

  test("REF-2: entries a chosen one uses", async () => {
    expect(await of("maker", relation("$usedBy", [ids.hammer!]))).toEqual(["Acme", "Bolt & Co"]);
    expect(await of("maker", relation("$usedBy", [ids.saw!]))).toEqual(["Bolt & Co"]);
    expect(await of("tool", relation("$usedBy", [ids.hammer!]))).toEqual([]);
  });

  test("WORDS-2: the two-step filter is gone: a list asked for it leaves the condition out and says so", async () => {
    ids.starter = await ctx.cms.create("kit", { name: "Starter", tools: [ids.hammer] });
    ids.cutting = await ctx.cms.create("kit", { name: "Cutting", tools: [ids.saw] });
    const asked = await ctx.cms.browse({ types: ["kit"], filter: { match: "all", items: [relation("$usesThrough", [ids.acme!])] }, select: ["name"], sort: { column: "name", direction: "asc" }, limit: 10, offset: 0 });
    expect(asked.rows.map((row) => row.values.name)).toEqual(["Cutting", "Starter"]);
    expect(asked.dropped).toEqual([`$usesThrough anyOf ${ids.acme}`]);
    expect(await of("kit", relation("$uses", [ids.hammer!]))).toEqual(["Starter"]);
  });

  test("SMALL-4: a sort the server can't do is left out and named, and the list still comes", async () => {
    for (const column of ["$uses", "$usedBy", "maker", "makers", "colors"]) {
      const asked = await ctx.cms.browse({ types: ["tool"], select: ["name"], sort: { column, direction: "asc" }, limit: 50, offset: 0 });
      expect(asked.rows.length).toBeGreaterThan(0);
      expect(asked.dropped).toEqual([`sorted by ${column}`]);
    }
    const byStatus = await ctx.cms.browse({ types: ["tool"], select: ["name"], sort: { column: "$status", direction: "asc" }, limit: 50, offset: 0 });
    expect(byStatus.dropped).toEqual([]);
  });

  test("REF-1: the relations are columns of every list, the page list's too, and read back from the address", async () => {
    const pages = await ctx.cms.browse({ types: ["guide", "story"], pages: true, filter: { match: "all", items: [relation("$uses", [ids.acme!])] }, select: ["title"], limit: 10, offset: 0 });
    expect(pages).toMatchObject({ total: 0, dropped: [] });
    const { f } = encodeFilter({ match: "all", items: [relation("$uses", [ids.acme!])] });
    expect(f).toEqual([`$uses.anyOf:${ids.acme}`]);
    expect(decodeFilter(listColumns(config, ["tool"]), f, null).filter.items).toEqual([relation("$uses", [ids.acme!])]);
  });

  test("USED-1: how many entries use one, by type, in either stage or in the published one", async () => {
    expect(await ctx.cms.usageCounts(ids.acme!)).toEqual([{ type: "tool", count: 2 }]);
    expect(await ctx.cms.usageCounts(ids.hammer!)).toEqual([{ type: "kit", count: 1 }]);
    // The wrench's draft dropped Acme, but its published version still holds it.
    expect(await ctx.cms.usageCounts(ids.acme!, "published")).toEqual([{ type: "tool", count: 2 }]);
    expect(await ctx.cms.usageCounts(ids.hammer!, "published")).toEqual([]);
  });
});

test("RANK-2, RANK-3: a search nobody sorted lists the best matches first, a title before an address, keeping the sort within each; a chosen sort, which isn't ranked, wins", async () => {
  for (const [title, path] of [["Labs and charts", "/viz-lab/charts"], ["Viz lab archive", "/archive"], ["The Viz Lab", "/the-viz-lab"], ["Old vizlabs", "/old"]]) await ctx.cms.create("guide", { title, path });
  const titles = async (more: Partial<BrowseOptions>) => (await ctx.cms.browse({ types: ["guide", "story"], pages: true, select: ["title"], searchFields: ["title", "path"], search: "viz lab", sort: { column: "tree" }, limit: 50, offset: 0, ...more })).rows.map((row) => row.values.title);
  expect(await titles({ rank: true })).toEqual(["The Viz Lab", "Viz lab archive", "Old vizlabs", "Labs and charts"]);
  expect(await titles({})).toEqual(["Viz lab archive", "Old vizlabs", "The Viz Lab", "Labs and charts"]);
  expect(await titles({ sort: { column: "title", direction: "asc" } })).toEqual(["Labs and charts", "Old vizlabs", "The Viz Lab", "Viz lab archive"]);
});

test("RANK-3: an asset whose file name or alt text has a word starting with the search comes before one holding it inside a word", async () => {
  for (const [filename, alt] of [["citizenship.pdf", ""], ["harbor.jpg", "A ship at dusk"], ["ship-plan.png", ""], ["shipping.csv", ""]]) await ctx.cms.create("asset", { url: `/media/${filename}`, filename, alt });
  const found = await ctx.cms.browse({ types: ["asset"], select: ["filename"], search: "ship", searchFields: ["filename", "alt"], sort: { column: "filename", direction: "asc" }, rank: true, limit: 50, offset: 0 });
  expect(found.rows.map((row) => row.values.filename)).toEqual(["harbor.jpg", "ship-plan.png", "shipping.csv", "citizenship.pdf"]);
});
