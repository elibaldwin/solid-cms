import { afterAll, beforeAll, expect, test } from "bun:test";
import { defineConfig } from "../config/define";
import { ConfigError, page } from "../schema/config";
import { f } from "../schema/fields";
import { type } from "../schema/types";
import type { Cms, InvalidationEvent } from "../server";
import { comp, reaches, setup } from "../test/fixture";
import { cacheControl } from "./control";
import { createTaggedCache } from "./tags";

// FRESH-2: a list given a tolerance purges no page that draws it; the page is kept no longer than the tolerance.
const topic = type("topic", { name: f.text({ required: true }) });
const story = type("story", { title: f.text({ required: true }), topic: f.ref(topic, { select: { name: true } }) });
const topics = comp("Topics", { list: f.query(topic, { select: { name: true }, orderBy: { name: "asc" }, limit: 10 }) });
const more = comp("More", { list: f.query(story, { select: { title: true }, orderBy: { title: "asc" }, limit: 10, tolerance: "2h" }) });
const landing = page("landingPage", {
  route: "/*path",
  fields: { title: f.text({ required: true }), topic: f.ref(topic, { select: { name: true } }) },
  allow: [topics, more],
  queries: { sameTopic: f.query(story, { select: { title: true }, where: { topic: { page: "topic" } }, orderBy: { title: "asc" }, limit: 5, tolerance: "1h" }) },
});
const config = defineConfig({ types: [topic, story], pages: [landing], components: [topics, more] });

let cms: Cms;
let close: () => Promise<void>;
const events: InvalidationEvent[] = [];
beforeAll(async () => {
  const made = await setup(config as Parameters<typeof setup>[0]);
  cms = made.cms;
  cms.onInvalidate((event) => void events.push(event));
  close = () => made.raw.close();
});
afterAll(() => close());

const purged = async (change: () => Promise<unknown>) => {
  events.length = 0;
  await change();
  return events.flatMap((event) => event.tags);
};

test("FRESH-2: a publish that changes only a tolerant list emits no tag of a page that draws it, and the page carries the smallest tolerance", async () => {
  const sport = await cms.create("topic", { name: "Sport" });
  await cms.publish(sport);
  const run = await cms.create("story", { title: "A run", topic: sport });
  await cms.publish(run);
  const blocks = [{ id: "t", type: "Topics", props: {} }, { id: "m", type: "More", props: {} }];
  const home = await cms.create("landingPage", { title: "Home", path: "/fresh", topic: sport, blocks });
  await cms.publish(home);

  const read = await cms.fetchPage("/fresh");
  expect(read.tolerance).toBe(3600);
  expect(read.page?.queries?.sameTopic?.items).toEqual([expect.objectContaining({ title: "A run" })]);
  const deps = read.deps;

  // A story joins both tolerant lists, one changes in them, and one leaves: none of it reaches the page.
  const swim = await cms.create("story", { title: "A swim", topic: sport });
  expect(reaches(deps, await purged(() => cms.publish(swim)))).toBe(false);
  expect(reaches(deps, await purged(() => cms.save(run, { title: "A long run", topic: sport }).then(() => cms.publish(run))))).toBe(false);
  expect(reaches(deps, await purged(() => cms.unpublish(swim)))).toBe(false);
  // Read again, it has the new list.
  expect((await cms.fetchPage("/fresh")).page?.queries?.sameTopic?.items).toEqual([expect.objectContaining({ title: "A long run" })]);

  // Its other dependencies purge it as before: an exact list, the topic it refers to, and itself.
  const chess = await cms.create("topic", { name: "Chess" });
  expect(reaches(deps, await purged(() => cms.publish(chess)))).toBe(true);
  expect(reaches(deps, await purged(() => cms.save(sport, { name: "Sports" }).then(() => cms.publish(sport))))).toBe(true);
  expect(reaches(deps, await purged(() => cms.save(home, { title: "Home page", path: "/fresh", topic: sport, blocks }).then(() => cms.publish(home))))).toBe(true);
});

test("FRESH-2: a page that draws a tolerant list is kept no longer than the tolerance, whether or not its type has a lifetime", () => {
  expect(cacheControl({}, undefined, 3600)).toBe("max-age=0, s-maxage=3600");
  expect(cacheControl({ cdn: 86400, staleWhileRevalidate: 60 }, { browser: 7200 }, 3600)).toBe("max-age=3600, s-maxage=3600, stale-while-revalidate=60");
  expect(cacheControl({ cdn: 300 }, undefined, 3600)).toBe("max-age=0, s-maxage=300");

  let now = 0;
  const cache = createTaggedCache<string>({ now: () => now });
  cache.set("/fresh", "<html>", ["a"], 3600);
  cache.set("/exact", "<html>", ["b"]);
  now = 3599_000;
  expect(cache.get("/fresh")).toBe("<html>");
  now = 3600_000;
  expect(cache.get("/fresh")).toBeUndefined();
  expect(cache.get("/exact")).toBe("<html>");
});

test("FRESH-2: a tolerance that isn't a duration is refused by name", () => {
  const bad = comp("Bad", { list: f.query(story, { select: { title: true }, limit: 3, tolerance: "soon" as "1h" }) });
  expect(() => defineConfig({ types: [topic, story], pages: [], components: [bad] })).toThrow(ConfigError);
  expect(() => defineConfig({ types: [topic, story], pages: [], components: [bad] })).toThrow(/Query "Bad.list"'s tolerance is "soon"/);
});
