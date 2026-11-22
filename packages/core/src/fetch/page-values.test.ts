import { afterAll, beforeAll, expect, test } from "bun:test";
import { defineConfig } from "../config/define";
import { page } from "../schema/config";
import { f } from "../schema/fields";
import { type } from "../schema/types";
import { comp, setup } from "../test/fixture";

// A filter whose value comes from the page filters by it, and lists nothing when the page doesn't have the value: an
// index on the column then serves it (PERF-1; FINDINGS, DOCS-5).
const topic = type("topic", { name: f.text({ required: true }) });
const note = page("note", {
  route: "/notes/:slug",
  fields: { title: f.text({ required: true }), topic: f.ref(topic, { select: { name: true } }) },
  allow: ["Others"],
  queries: { others: f.query("note", { select: { title: true }, where: { topic: { page: "topic" } }, orderBy: { title: "asc" }, limit: 10 }) },
});
const others = comp("Others", { list: f.pageQuery("others") });
const config = defineConfig({ types: [topic], pages: [note], components: [others] });

let ctx: Awaited<ReturnType<typeof setup>>;
beforeAll(async () => {
  ctx = await setup(config);
});
afterAll(() => ctx.raw.close());

test("PERF-1: a page lists the entries that share its value, and a page without the value lists none, not all", async () => {
  const { cms } = ctx;
  const tides = await cms.create("topic", { name: "Tides" });
  await cms.publish(tides);
  const blocks = [{ id: "o", type: "Others", props: {} }];
  for (const [path, title, value] of [["/notes/a", "A", tides], ["/notes/b", "B", tides], ["/notes/c", "C", undefined]] as const) {
    const id = await cms.create("note", { title, path, ...(value ? { topic: value } : {}), blocks });
    await cms.publish(id);
  }
  const titles = async (path: string) => ((await cms.fetchPage(path)).page!.queries!.others as { items: { title: string }[] }).items.map((item) => item.title);
  expect(await titles("/notes/a")).toEqual(["A", "B"]);
  expect(await titles("/notes/c")).toEqual([]);
});
