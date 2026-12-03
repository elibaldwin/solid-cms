import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { defineConfig } from "../config/define";
import { page } from "../schema/config";
import { f, type QueryList } from "../schema/fields";
import { type } from "../schema/types";
import type { InvalidationEvent } from "../cache/invalidation";
import { block, comp, entriesOf, listed, setup } from "../test/fixture";
import { PAGE_READ_STEPS } from "../db/instrument";

const topic = type("topic", { name: f.text({ required: true }) });
const post = type("post", {
  title: f.text({ required: true }),
  body: f.text(),
  publishedOn: f.date(),
  featured: f.boolean(),
  topic: f.ref(topic, { select: { name: true } }),
  tags: f.refs(topic, { select: { name: true } }),
});

const components = [
  comp("Section", {}, { children: {} }),
  // ONE-1: what find always had, in a query prop: $and, a list written out, and a path through a list of references.
  comp("Mixed", { posts: f.query(post, { select: { title: true }, where: { $and: [{ title: { in: ["p1", "p2", "p3", "p4"] } }, { "tags.name": "News" }] }, orderBy: { title: "asc" }, limit: 50 }) }),
  comp("Latest", {
    topic: f.ref(topic, { select: { name: true } }),
    count: f.number({ default: 3 }),
    posts: f.query(post, {
      select: { title: true, publishedOn: true, topic: { name: true } },
      where: { topic: { prop: "topic" } },
      orderBy: { publishedOn: "desc" },
      limit: { prop: "count", default: 3, max: 5 },
      page: { url: "page" },
    }),
  }),
  comp("Featured", { posts: f.query(post, { select: { title: true }, where: { featured: true, publishedOn: { gte: { url: "since" } } }, orderBy: { title: "asc" }, limit: 50 }) }),
  comp("Tagged", { tag: f.ref(topic, { select: { name: true } }), posts: f.query(post, { select: { title: true }, where: { tags: { has: { prop: "tag" } } }, orderBy: { title: "asc" }, limit: 50 }) }),
  // An $or of a reference and a list of more of them, either of which may be left out.
  comp("Either", {
    topic: f.ref(topic, { select: { name: true } }),
    more: f.array(f.object({ to: f.ref(topic, { select: { name: true } }) })),
    // The first branch's title filter, from the URL, doesn't filter when it isn't given.
    posts: f.query(post, { select: { title: true }, where: { $or: [{ topic: { prop: "topic" }, title: { contains: { url: "q" } } }, { topic: { in: { prop: "more", key: "to" } } }] }, orderBy: { title: "asc" }, limit: 50 }),
  }),
  comp("AboutTopic", { posts: f.query(post, { select: { title: true }, where: { topic: { page: "topic" }, title: { contains: { url: "q" } } }, orderBy: { title: "asc" }, limit: 50 }) }),
];
const listing = page("listing", { route: "/*path", fields: { title: f.text({ required: true }), topic: f.ref(topic, { select: { name: true } }) }, allow: components });
const input = { types: [topic, post], pages: [listing], components };
const config = defineConfig(input);

let ctx: Awaited<ReturnType<typeof setup>>;
const ids = { news: "", sport: "", posts: [] as string[], draftOnly: "" };
const titles = (value: unknown) => (value as QueryList<{ title: string }>).items.map((item) => item.title);

beforeAll(async () => {
  ctx = await setup(config);
  const { cms } = ctx;
  ids.news = await cms.create("topic", { name: "News" });
  ids.sport = await cms.create("topic", { name: "Sport" });
  for (const id of [ids.news, ids.sport]) await cms.publish(id);
  // Eight posts, alternating topic. The newest is p8.
  for (let index = 1; index <= 8; index++) {
    const id = await cms.create("post", {
      title: `p${index}`,
      body: "not projected",
      publishedOn: `2026-01-0${index}`,
      featured: index % 4 === 0,
      topic: index % 2 === 0 ? ids.news : ids.sport,
      tags: index <= 2 ? [ids.sport, ids.news] : [],
    });
    await cms.publish(id);
    ids.posts.push(id);
  }
  ids.draftOnly = await cms.create("post", { title: "p9 draft", publishedOn: "2026-01-09", topic: ids.news });
});
afterAll(() => ctx.raw.close());

async function listingPage(path: string, blocks: unknown[], fields: Record<string, unknown> = {}) {
  const id = await ctx.cms.create("listing", { title: path, path, blocks, ...fields });
  await ctx.cms.publish(id);
  return id;
}

test("ONE-1: a query prop has what find has: $and, a list written out, a path through a list of references", async () => {
  await listingPage("/q-mixed", [block("Mixed")]);
  const { page: fetched } = await ctx.cms.fetchPage("/q-mixed");
  expect(titles(fetched!.blocks[0]!.props.posts)).toEqual(["p1", "p2"]);
});

describe("PLAT-1: query props", () => {
  test("FETCH-6: every query on a page, nested or not, runs in the page's same round trips", async () => {
    const { cms, log } = ctx;
    await listingPage("/q-all", [
      block("Latest"),
      block("Section", {}, { children: [block("Latest", { topic: ids.news, count: 2 }), block("Featured")] }),
      block("Tagged", { tag: ids.news }),
    ]);

    log.reset();
    const { page: fetched } = await cms.fetchPage("/q-all");
    expect(log.count).toBe(PAGE_READ_STEPS);

    const [all, section, tagged] = fetched!.blocks;
    const latest = all!.props.posts as QueryList<Record<string, unknown>>;
    expect(latest).toMatchObject({ total: 8, page: 1, pages: 3, pageSize: 3 });
    // Only the projection comes back, with its references resolved.
    expect(latest.items[0]).toEqual({ id: ids.posts[7], type: "post", title: "p8", publishedOn: "2026-01-08", topic: { id: ids.news, type: "topic", name: "News" } });
    expect(titles(latest)).toEqual(["p8", "p7", "p6"]);

    const [news, featured] = section!.slots!.children!;
    expect(titles(news!.props.posts)).toEqual(["p8", "p6"]);
    expect(news!.props.posts).toMatchObject({ total: 4, pages: 2, pageSize: 2 });
    // The block's own stored props are still there: the reference resolved, the number as stored.
    expect(news!.props.topic).toEqual({ id: ids.news, type: "topic", name: "News" });
    expect(titles(featured!.props.posts)).toEqual(["p4", "p8"]);
    expect(titles(tagged!.props.posts)).toEqual(["p1", "p2"]);
  });

  test("the limit comes from the block's prop, within the declared maximum", async () => {
    await listingPage("/q-limit", [block("Latest", { count: 100 }), block("Latest", { count: 0 }), block("Latest", { count: 1.9 })]);
    const { page: fetched } = await ctx.cms.fetchPage("/q-limit");
    expect(fetched!.blocks.map((item) => (item.props.posts as QueryList<unknown>).items.length)).toEqual([5, 0, 1]);
    expect(fetched!.blocks[1]!.props.posts).toMatchObject({ total: 8, pages: 0 });
  });

  test("pagination and filters read the URL; anything that isn't a value doesn't filter or break", async () => {
    const { cms, log } = ctx;
    await listingPage("/q-url", [block("Latest"), block("Featured")]);

    log.reset();
    const second = await cms.fetchPage("/q-url", { url: { page: "2", since: "2026-01-05" } });
    expect(log.count).toBe(PAGE_READ_STEPS);
    expect(titles(second.page!.blocks[0]!.props.posts)).toEqual(["p5", "p4", "p3"]);
    expect(second.page!.blocks[0]!.props.posts).toMatchObject({ page: 2, pages: 3, total: 8 });
    expect(titles(second.page!.blocks[1]!.props.posts)).toEqual(["p8"]);

    const last = await cms.fetchPage("/q-url", { url: { page: "3" } });
    expect(titles(last.page!.blocks[0]!.props.posts)).toEqual(["p2", "p1"]);
    const beyond = await cms.fetchPage("/q-url", { url: { page: "9" } });
    expect(beyond.page!.blocks[0]!.props.posts).toMatchObject({ items: [], page: 9, total: 8 });

    const mangled: Record<string, string>[] = [{ page: "abc", since: "yesterday" }, { page: "-1" }, { page: "0" }, { page: "1; drop table post" }, { since: "' or 1=1 --" }];
    for (const url of mangled) {
      const result = await cms.fetchPage("/q-url", { url });
      expect(titles(result.page!.blocks[0]!.props.posts)).toEqual(["p8", "p7", "p6"]);
      expect(titles(result.page!.blocks[1]!.props.posts)).toEqual(["p4", "p8"]);
    }
  });

  test("a query can filter by the page it is on", async () => {
    await listingPage("/q-about", [block("AboutTopic")], { topic: ids.sport });
    const { page: fetched } = await ctx.cms.fetchPage("/q-about");
    expect(titles(fetched!.blocks[0]!.props.posts)).toEqual(["p1", "p3", "p5", "p7"]);
    const searched = await ctx.cms.fetchPage("/q-about", { url: { q: "P7" } });
    expect(titles(searched.page!.blocks[0]!.props.posts)).toEqual(["p7"]);
  });

  test("OWN-1: a list reads the same in a page's draft read as in its published one: another entry's draft never shows", async () => {
    await listingPage("/q-stage", [block("Latest", { topic: ids.news, count: 1 })]);
    const published = await ctx.cms.fetchPage("/q-stage");
    expect(titles(published.page!.blocks[0]!.props.posts)).toEqual(["p8"]);
    const draft = await ctx.cms.fetchPage("/q-stage", { stage: "draft" });
    expect(titles(draft.page!.blocks[0]!.props.posts)).toEqual(["p8"]);
    expect(draft.page!.blocks[0]!.props.posts).toEqual(published.page!.blocks[0]!.props.posts);
  });

  test("queries in content that isn't saved yet resolve in the same round tripss", async () => {
    const { cms, log } = ctx;
    const unsaved = block("Latest", { topic: ids.sport, count: 2 });
    log.reset();
    const resolved = await cms.resolveRefs("listing", { title: "Unsaved", path: "/unsaved", blocks: [unsaved] }, { url: { page: "2" } });
    expect(log.count).toBe(PAGE_READ_STEPS);
    expect(titles(resolved[`blocks/${unsaved.id}/posts`]![0])).toEqual(["p3", "p1"]);
    expect(resolved[`blocks/${unsaved.id}/topic`]).toEqual([{ id: ids.sport, type: "topic", name: "Sport" }]);
  });

  test("a query that reads neither the URL nor the page still resolves, saved or not", async () => {
    const plain = defineConfig({
      types: [topic],
      pages: [page("plain", { route: "/*path", fields: { title: f.text() }, allow: ["Topics"] })],
      components: [comp("Topics", { topics: f.query(topic, { select: { name: true }, orderBy: { name: "asc" }, limit: 10 }) })],
    });
    const other = await setup(plain);
    try {
      for (const name of ["B", "A"]) await other.cms.publish(await other.cms.create("topic", { name }));
      const item = block("Topics");
      await other.cms.publish(await other.cms.create("plain", { title: "Plain", path: "/plain", blocks: [item] }));
      const names = (value: unknown) => (value as QueryList<{ name: string }>).items.map((entry) => entry.name);
      expect(names((await other.cms.fetchPage("/plain", { url: { page: "2" } })).page!.blocks[0]!.props.topics)).toEqual(["A", "B"]);
      const resolved = await other.cms.resolveRefs("plain", { title: "Plain", path: "/plain", blocks: [item] });
      expect(names(resolved[`blocks/${item.id}/topics`]![0])).toEqual(["A", "B"]);
    } finally {
      await other.raw.close();
    }
  });

  test("nothing is stored for a query prop", async () => {
    const stored = ctx.cms.create("listing", { title: "Bad", path: "/q-bad", blocks: [block("Featured", { posts: { items: [] } })] });
    await expect(stored).rejects.toThrow(/posts: is computed/);
  });

  test("a query that doesn't fit the schema is rejected when the config loads", () => {
    const broken = (props: Record<string, never>) => () => defineConfig({ ...input, components: [...components, comp("Broken", props)] });
    const select = { title: true } as const;
    expect(broken({ posts: f.query("nope", { select: {}, limit: 1 }) as never })).toThrow(/unknown type "nope"/);
    expect(broken({ posts: f.query("post", { select, where: { nope: 1 }, limit: 1 }) as never })).toThrow(/filters on "nope"/);
    expect(broken({ posts: f.query("post", { select, where: { topic: { prop: "missing" } }, limit: 1 }) as never })).toThrow(/prop "missing"/);
    expect(broken({ posts: f.query("post", { select, where: { tags: "x" }, limit: 1 }) as never })).toThrow(/has/);
    expect(broken({ posts: f.query("post", { select, orderBy: { nope: "asc" }, limit: 1 }) as never })).toThrow(/sort by "nope"/);
    expect(broken({ posts: f.query("post", { select, limit: { prop: "count", default: 1, max: 2 } }) as never })).toThrow(/not a number prop/);
    expect(broken({ posts: f.query("post", { select: { nope: true }, limit: 1 }) as never })).toThrow(/nope/);
    expect(broken({ lists: f.array(f.object({ posts: f.query("post", { select, limit: 1 }) })) as never })).toThrow(/nested/);
    expect(() => defineConfig({ ...input, types: [topic, post, type("bad", { posts: f.query("post", { select, limit: 1 }) })] })).toThrow(/Queries are for component props/);
  });
});

describe("CACHE-1: a query's results are dependencies", () => {
  test("a page depends on the entries it lists and on a tag for each query; publishing a matching entry names that tag", async () => {
    const { cms } = ctx;
    await listingPage("/q-deps-news", [block("Latest", { topic: ids.news, count: 1 })]);
    await listingPage("/q-deps-all", [block("Featured")]);
    const news = (await cms.fetchPage("/q-deps-news")).deps;
    const all = (await cms.fetchPage("/q-deps-all")).deps;
    // A list is one tag, keyed by the value it filters on (DEPS-2); the entries it lists aren't named.
    expect(news).not.toContain(ids.posts[7]!);
    expect(entriesOf(news)).toContain(ids.news);
    expect(listed(news, ids.news)).toBe(true);
    expect(listed(news)).toBe(false);
    expect(listed(all)).toBe(true);

    const events: InvalidationEvent[] = [];
    const stop = cms.onInvalidate((event) => void events.push(event));
    const touches = (deps: string[]) => events.at(-1)!.tags.some((tag) => deps.includes(tag));

    // A new post about sport is on neither page yet, and only the unfiltered one could list it.
    const fresh = await cms.create("post", { title: "p10", publishedOn: "2026-01-10", topic: ids.sport, featured: true });
    await cms.publish(fresh);
    expect(touches(all)).toBe(true);
    expect(touches(news)).toBe(false);

    // Moving it to news changes both the topic it leaves and the one it joins.
    await cms.save(fresh, { title: "p10", publishedOn: "2026-01-10", topic: ids.news, featured: true });
    await cms.publish(fresh);
    expect(listed(events.at(-1)!.tags, ids.sport) && listed(events.at(-1)!.tags, ids.news)).toBe(true);
    expect(touches(news)).toBe(true);

    await cms.unpublish(fresh);
    expect(touches(news)).toBe(true);
    expect(touches(all)).toBe(true);

    // Deleting a draft changes no published page. Deleting a published entry changes the lists it was in.
    const count = events.length;
    await cms.delete(fresh);
    expect(events).toHaveLength(count);
    const gone = await cms.create("post", { title: "p11", publishedOn: "2026-01-11", topic: ids.news });
    await cms.publish(gone);
    await cms.delete(gone);
    expect(events.at(-1)).toMatchObject({ reason: "delete", entry: gone });
    expect(touches(news)).toBe(true);
    stop();
  });
});

test("ONE-1 (issue 56): in an $or, a branch whose value isn't given adds nothing; only with none given does it not filter", async () => {
  const { cms } = ctx;
  const listed = async (path: string, props: Record<string, unknown>) => {
    const id = await cms.create("listing", { title: path, path, blocks: [block("Either", props)] });
    await cms.publish(id);
    return titles((await cms.fetchPage(path)).page!.blocks[0]!.props.posts);
  };
  const news = ["p2", "p4", "p6", "p8"];
  expect(await listed("/either-one", { topic: ids.news })).toEqual(news);
  expect(await listed("/either-more", { more: [{ to: ids.news }] })).toEqual(news);
  expect(await listed("/either-both", { topic: ids.news, more: [{ to: ids.sport }] })).toHaveLength(8);
  expect(await listed("/either-none", {})).toHaveLength(8);
  const { page } = await cms.fetchPage("/either-one", { url: { q: "8" } });
  expect(titles(page!.blocks[0]!.props.posts)).toEqual(["p8"]);
});
