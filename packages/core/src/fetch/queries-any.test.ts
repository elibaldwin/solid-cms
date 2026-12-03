import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { defineConfig } from "../config/define";
import { page } from "../schema/config";
import { f, type QueryList } from "../schema/fields";
import { type } from "../schema/types";
import { block, comp, reaches, setup } from "../test/fixture";
import { PAGE_READ_STEPS } from "../db/instrument";

const topic = type("topic", { name: f.text({ required: true }) });
const related = f.queryAny(["story", "note"], {
  select: { title: true },
  where: { id: { ne: { page: "id" } } },
  byType: { note: { $or: [{ kind: null }, { kind: { ne: "skip" } }] } },
  types: { prop: "kinds" },
  tiers: [{ $or: [{ topic: { page: "topic" } }, { alt: { page: "topic" } }] }, { $or: [{ topic: { page: "alt" } }, { alt: { page: "alt" } }] }],
  orderBy: { $publishedAt: "desc" },
  limit: { prop: "count", default: 10, max: 10 },
});
const components = [comp("Related", { kinds: f.multiSelect(["story", "note"]), count: f.number({ default: 10 }), items: related })];
const fields = { title: f.text({ required: true }), topic: f.ref(topic, { select: { name: true } }), alt: f.ref(topic, { select: { name: true } }) };
const story = page("story", { route: "/stories/*path", fields, allow: components });
const note = page("note", { route: "/notes/*path", fields: { ...fields, kind: f.text() }, allow: components });
const input = { types: [topic], pages: [story, note], components };
const config = defineConfig(input);

let ctx: Awaited<ReturnType<typeof setup>>;
const topics: Record<string, string> = {};
const titles = (value: unknown) => (value as QueryList<{ title: string }>).items.map((item) => item.title);

async function publish(kind: "story" | "note", title: string, data: Record<string, unknown> = {}, blocks: unknown[] = []) {
  const id = await ctx.cms.create(kind, { title, path: `/${kind === "story" ? "stories" : "notes"}/${title}`, blocks, ...data });
  await ctx.cms.publish(id);
  return id;
}

beforeAll(async () => {
  ctx = await setup(config);
  for (const name of ["A", "B", "C"]) {
    topics[name] = await ctx.cms.create("topic", { name });
    await ctx.cms.publish(topics[name]);
  }
  // Published in this order, so s1 is the oldest.
  await publish("story", "s1", { topic: topics.A });
  await publish("story", "s2", { topic: topics.C, alt: topics.B });
  await publish("story", "s3", { topic: topics.C });
  await publish("note", "n1", { topic: topics.B });
  await publish("note", "n2", { topic: topics.C, alt: topics.A });
  await publish("note", "n3", { topic: topics.A, kind: "skip" });
  await publish("story", "here", { topic: topics.A, alt: topics.B }, [block("Related"), block("Related", { kinds: ["story"] }), block("Related", { count: 3 }), block("Related", { count: 0 })]);
  await publish("story", "only-b", { topic: topics.B }, [block("Related")]);
});
afterAll(() => ctx.raw.close());

describe("NEEDS-2: a query over several types", () => {
  test("REL-1: one list across the types, in the page's category first, then its secondary one, newest first, without the page itself", async () => {
    ctx.log.reset();
    const { page: fetched } = await ctx.cms.fetchPage("/stories/here");
    expect(ctx.log.count).toBe(PAGE_READ_STEPS);
    const [all, stories, three, none] = fetched!.blocks.map((each) => each.props.items);
    expect(titles(all)).toEqual(["n2", "s1", "only-b", "n1", "s2"]);
    expect(all).toMatchObject({ total: 5 });
    expect((all as QueryList<{ type: string }>).items.map((item) => item.type)).toEqual(["note", "story", "story", "note", "story"]);
    expect(titles(stories)).toEqual(["s1", "only-b", "s2"]);
    expect(titles(three)).toEqual(["n2", "s1", "only-b"]);
    expect(three).toMatchObject({ total: 5, pages: 2 });
    // With no entries on the page, they are still counted.
    expect(none).toMatchObject({ items: [], total: 5 });
  });

  test("a tier whose value the page doesn't have matches nothing", async () => {
    const { page: fetched } = await ctx.cms.fetchPage("/stories/only-b");
    expect(titles(fetched!.blocks[0]!.props.items)).toEqual(["here", "n1", "s2"]);
  });

  test("a new entry of each type the query reads purges the page: the list is newest first", async () => {
    const { deps } = await ctx.cms.fetchPage("/stories/here");
    for (const kind of ["story", "note"] as const) {
      const tags: string[] = [];
      const stop = ctx.cms.onInvalidate((event) => void tags.push(...event.tags));
      // A note marked to skip lists nowhere, so the lists below stay as they are; it is newer than all of them.
      await publish(kind, `new-${kind}`, kind === "note" ? { kind: "skip" } : {});
      stop();
      expect(reaches(deps, tags)).toBe(true);
    }
  });

  test("a query over several types that doesn't fit the schema is rejected when the config loads", () => {
    const broken = (items: unknown) => () => defineConfig({ ...input, components: [...components, comp("Broken", { items: items as never })] });
    expect(broken(f.queryAny(["story", "note"], { select: { kind: true }, limit: 1 }))).toThrow(/kind/);
    expect(broken(f.queryAny(["story", "note"], { select: { title: true }, byType: { topic: {} }, limit: 1 }))).toThrow(/doesn't read/);
    expect(broken(f.queryAny(["story", "note"], { select: { title: true }, orderBy: { kind: "asc" }, limit: 1 }))).toThrow(/sort by "kind" of "story"/);
    expect(broken(f.queryAny(["story", "note"], { select: { title: true }, types: { prop: "missing" }, limit: 1 }))).toThrow(/prop "missing"/);
  });
});
