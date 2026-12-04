import { afterAll, beforeAll, expect, test } from "bun:test";
import { defineConfig } from "../config/define";
import { page } from "../schema/config";
import { f, type QueryList } from "../schema/fields";
import { queryUrlParams } from "../schema/queries";
import { block, comp, setup } from "../test/fixture";

// A query over several types reads each type's own fields too, and a list prop can be narrowed to the values that
// apply to one type: the related lists' content formats (REL-2).
const listed = f.queryAny(["story", "note"], {
  select: { title: true },
  selectByType: { story: { format: true }, note: { labels: true } },
  byType: { story: { format: { in: { prop: "formats", only: ["long", "short"] } } } },
  orderBy: { title: "asc" },
  limit: 10,
});
const formats = f.multiSelect(["long", "short", "video"]);
const picked = f.queryAny(["story", "note"], { select: { title: true, path: true }, where: { path: { in: { prop: "links", key: "url" } } }, orderBy: { title: "asc" }, limit: 10 });
const tabbed = f.queryAny(["story", "note"], { select: { title: true }, where: { path: { in: { prop: "tabs", key: "cards.url" } } }, orderBy: { title: "asc" }, limit: 10 });
const one = f.query("story", { select: { title: true }, where: { path: { in: { prop: "link" } } }, limit: 10 });
const form = f.query("story", { select: { title: true }, where: { format: { url: "format" } }, params: ["amount"], limit: 5 });
const components = [comp("List", { formats, items: listed }), comp("Picked", { links: f.array(f.object({ url: f.text() })), items: picked }), comp("One", { link: f.text(), items: one }), comp("Form", { rows: form }), comp("Tabbed", { tabs: f.array(f.object({ cards: f.array(f.object({ url: f.text() })) })), items: tabbed })];
const story = page("story", { route: "/stories/:slug", fields: { title: f.text({ required: true }), format: f.text({ default: "long" }) }, allow: components });
const note = page("note", { route: "/notes/:slug", fields: { title: f.text({ required: true }), labels: f.array(f.text()) }, allow: components });
const config = defineConfig({ pages: [story, note], components });

let ctx: Awaited<ReturnType<typeof setup>>;
beforeAll(async () => {
  ctx = await setup(config);
  for (const [title, format] of [["Long read", "long"], ["Short read", "short"]] as const) await ctx.cms.publish(await ctx.cms.create("story", { title, format, path: `/stories/${format}` }));
  // Stored before the field had a value: it reads as the field's default.
  await ctx.cms.publish(await ctx.cms.create("story", { title: "Old read", path: "/stories/old" }));
  await ctx.cms.publish(await ctx.cms.create("note", { title: "Note", labels: ["tides"], path: "/notes/a", blocks: [block("List", { formats: ["long"] }), block("List", { formats: ["video"] }), block("List"), block("Picked", { links: [{ url: "https://example.org/stories/short/" }, { url: " /stories/long?from=here " }, { url: "/stories/none" }] }), block("One", { link: "/stories/short/" }), block("Form"), block("Tabbed", { tabs: [{ cards: [{ url: "/stories/long/" }, { url: "" }] }, { cards: [{ url: "https://example.org/notes/a" }] }, {}] })] }));
});
// When beforeAll fails, ctx is unset; that failure is the one to read.
afterAll(() => ctx?.raw.close());

test("REL-2: a list across types reads each type's own fields, and a list prop narrowed to one type's values filters only by those", async () => {
  const { page: fetched } = await ctx.cms.fetchPage("/notes/a");
  const [long, video, all] = fetched!.blocks.slice(0, 3).map((each) => (each.props.items as QueryList<Record<string, unknown>>).items);
  expect(fetched!.blocks).toHaveLength(7);
  expect(long).toEqual([expect.objectContaining({ title: "Long read", format: "long" }), expect.objectContaining({ title: "Note", labels: ["tides"] }), expect.objectContaining({ title: "Old read" })]);
  expect(long![0]).not.toHaveProperty("labels");
  // None of the prop's values is a story's format, so stories aren't filtered by it.
  expect(video!.map((item) => item.title)).toEqual(["Long read", "Note", "Old read", "Short read"]);
  expect(all!.map((item) => item.title)).toEqual(["Long read", "Note", "Old read", "Short read"]);
});

test("REL-2: pages picked by the addresses in a list of links, written with the site's origin, a query or a closing slash", async () => {
  const { page: fetched } = await ctx.cms.fetchPage("/notes/a");
  const items = (fetched!.blocks[3]!.props.items as QueryList<{ title: string }>).items;
  expect(items.map((item) => item.title)).toEqual(["Long read", "Short read"]);
  // A single address is a list of one.
  expect((fetched!.blocks[4]!.props.items as QueryList<{ title: string }>).items.map((item) => item.title)).toEqual(["Short read"]);
});

test("REL-2: pages picked by the addresses in lists inside a list, a tab's cards", async () => {
  const { page: fetched } = await ctx.cms.fetchPage("/notes/a");
  expect((fetched!.blocks[6]!.props.items as QueryList<{ title: string }>).items.map((item) => item.title)).toEqual(["Long read", "Note"]);
});

test("QUIET-4: a list's component reads more of the address, a form's other fields, and the page is cached by them", async () => {
  const { page: fetched } = await ctx.cms.fetchPage("/notes/a", { url: { format: "long", amount: "12", other: "x" } });
  const rows = fetched!.blocks[5]!.props.rows as QueryList<{ title: string }>;
  expect(rows.items.map((item) => item.title)).toEqual(["Long read"]);
  expect(rows.params).toEqual({ format: "long", amount: "12" });
  expect(queryUrlParams(config)).toEqual(expect.arrayContaining(["amount", "format"]));
});

test("a type's own fields must belong to a type the query reads", () => {
  const broken = f.queryAny(["story", "note"], { select: { title: true }, selectByType: { other: { title: true } }, limit: 1 });
  expect(() => defineConfig({ pages: [story, note], components: [...components, comp("Broken", { items: broken })] })).toThrow(/selects fields of "other"/);
});
