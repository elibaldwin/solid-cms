import { afterAll, beforeAll, expect, test } from "bun:test";
import { defineConfig } from "../config/define";
import { page } from "../schema/config";
import { f, type QueryList } from "../schema/fields";
import { type } from "../schema/types";
import { comp, setup } from "../test/fixture";

// A page whose blocks list what points at the page itself: a section front, an author's stories.
const section = page("section", { route: "/:slug", fields: { title: f.text({ required: true }) }, allow: ["Front"] });
const story = type("story", { title: f.text({ required: true }), section: f.ref(section, { select: { title: true } }) });
const front = comp("Front", {
  stories: f.query(story, {
    select: { title: true },
    where: { section: { page: "id" }, title: { contains: { url: "q" } } },
    orderBy: { title: "asc" },
    limit: 2,
    page: { url: "page" },
    sort: { url: "sort", options: { az: { title: "asc" }, za: { title: "desc" } }, default: "az" },
  }),
});
const config = defineConfig({ types: [story], pages: [section], components: [front] });

let ctx: Awaited<ReturnType<typeof setup>>;
beforeAll(async () => {
  ctx = await setup(config);
  const { cms } = ctx;
  for (const [id, path] of [["s-a", "/a"], ["s-b", "/b"]] as const) {
    await cms.create("section", { title: path, path, blocks: [{ id: "f", type: "Front", props: {} }] }, { id });
    await cms.publish(id);
  }
  for (const [title, sectionId] of [["Alpha", "s-a"], ["Beta", "s-a"], ["Gamma", "s-a"], ["Delta", "s-b"]] as const) await cms.publish(await cms.create("story", { title, section: sectionId }));
});
afterAll(() => ctx.raw.close());

const titles = (list: unknown) => (list as QueryList<{ title: string }>).items.map((item) => item.title);

test("a query of what points at the page reads the page's id, in the editor's read as on the published page", async () => {
  const { cms } = ctx;
  const published = await cms.fetchPage("/a");
  expect(titles(published.page!.blocks[0]!.props.stories)).toEqual(["Alpha", "Beta"]);
  expect(titles((await cms.fetchPage("/b")).page!.blocks[0]!.props.stories)).toEqual(["Delta"]);
  // The editor sends the page's fields, which don't include its id, and the id beside them.
  const entry = (await cms.get("s-b"))!;
  const { resolved } = await cms.resolveContent("section", entry.data, { id: "s-b" });
  expect(titles(resolved["blocks/f/stories"]![0])).toEqual(["Delta"]);
});

test("a query's result says which of the address's parameters it read, so its links can keep them", async () => {
  const { cms } = ctx;
  const second = (await cms.fetchPage("/a", { url: { page: "2", q: "a", other: "x" } })).page!.blocks[0]!.props.stories as QueryList<{ title: string }>;
  expect(second).toMatchObject({ page: 2, pages: 2, total: 3, params: { page: "2", q: "a" } });
  expect(titles(second)).toEqual(["Gamma"]);
  expect(((await cms.fetchPage("/a")).page!.blocks[0]!.props.stories as QueryList<unknown>).params).toEqual({});
});

test("a reader chooses the order with a URL parameter; an order that isn't one of the list's is the default", async () => {
  const { cms } = ctx;
  const read = async (url: Record<string, string>) => titles((await cms.fetchPage("/a", { url })).page!.blocks[0]!.props.stories);
  expect(await read({ sort: "za" })).toEqual(["Gamma", "Beta"]);
  expect(await read({ sort: "za", page: "2" })).toEqual(["Alpha"]);
  expect(await read({ sort: "nonsense" })).toEqual(["Alpha", "Beta"]);
  expect(((await cms.fetchPage("/a", { url: { sort: "za" } })).page!.blocks[0]!.props.stories as QueryList<unknown>).params).toEqual({ sort: "za" });
});
