import { afterAll, beforeAll, expect, test } from "bun:test";
import { defineConfig } from "./config/define";
import { codePage } from "./schema/code-pages";
import { ConfigError, page } from "./schema/config";
import { f } from "./schema/fields";
import { type } from "./schema/types";
import { codePageClashes, type Cms } from "./server";
import type { Db } from "./db/types";
import { listed as listsAll, reaches, setup } from "./test/fixture";

// ROUTE-1 and ROUTE-2: a page declared in code, read with its queries in the page's one statement, ahead of any entry
// at its address; one found by a query is there only while the query finds something.
const topic = type("topic", { name: f.text({ required: true }), slug: f.text({ required: true }) });
const story = type("story", { title: f.text({ required: true }), topic: f.ref(topic, { select: { name: true } }) });
const landing = page("landingPage", { route: "/*path", fields: { title: f.text({ required: true }), to: f.link() }, allow: [] });
const search = codePage("search", {
  label: "Search",
  address: "/search",
  queries: { stories: f.query(story, { select: { title: true }, search: { url: "q" }, limit: 10 }) },
  head: ({ queries }) => ({ title: `Search (${(queries.stories as { total: number }).total})` }),
});
const listing = codePage("listing", {
  label: "Topic listing",
  address: "/:slug/index",
  fields: ({ slug }) => ({ slug: slug!, kind: "listing" }),
  queries: {
    topic: f.query(topic, { select: { name: true }, where: { slug: { page: "slug" } }, limit: 1 }),
    stories: f.query(story, { select: { title: true }, where: { "topic.slug": { page: "slug" } }, limit: 10 }),
  },
  found: "topic",
  head: ({ fields, queries }) => ({ title: `${(queries.topic as { items: { name: string }[] }).items[0]?.name} (${String(fields.kind)})`, noindex: true }),
});
const config = defineConfig({ types: [topic, story], pages: [landing], codePages: [search, listing], components: [] });

let cms: Cms;
let db: Db;
let close: () => Promise<void>;
beforeAll(async () => {
  const made = await setup(config as Parameters<typeof setup>[0]);
  cms = made.cms;
  db = made.db;
  close = () => made.raw.close();
});
afterAll(() => close());

const refused = async (write: Promise<unknown>) => {
  try {
    await write;
  } catch (error) {
    return (error as { issues?: { path: string; message: string }[] }).issues;
  }
  return "written";
};

test("ROUTE-1: a code page's config is checked: its own name, an address of its own, and a found among its queries", () => {
  const build = (...pages: Parameters<typeof codePage>[]) => () => defineConfig({ types: [topic], pages: [landing], codePages: pages.map(([name, def]) => codePage(name, def)), components: [] });
  const head = () => ({ title: "x" });
  expect(build(["topic", { label: "T", address: "/t", head }])).toThrow(ConfigError);
  expect(build(["landingPage", { label: "T", address: "/t", head }])).toThrow('Code page "landingPage" has the name of a type.');
  expect(build(["a", { label: "A", address: "/:x/index", head }], ["b", { label: "B", address: "/:y/index", head }])).toThrow('Code page "b" has the address of code page "a".');
  expect(build(["a", { label: "A", address: "search", head }])).toThrow(ConfigError);
  expect(build(["a", { label: "A", address: "/a", found: "nothing", head }])).toThrow('Code page "a" is found by "nothing", which isn\'t one of its queries.');
});

test("ROUTE-1: a code page is read with its queries and head in one statement, and depends on what its queries read", async () => {
  const sport = await cms.create("topic", { name: "Sport", slug: "sport" });
  await cms.publish(sport);
  const run = await cms.create("story", { title: "A run", topic: sport });
  await cms.publish(run);

  const found = await cms.fetchPage("/search", { url: { q: "run" } });
  expect(found.page).toMatchObject({ id: "", type: "search", path: "/search", blocks: [], head: { title: "Search (1)" } });
  expect(found.page?.queries?.stories?.items).toEqual([expect.objectContaining({ title: "A run" })]);
  expect(listsAll(found.deps)).toBe(true);

  const listed = await cms.fetchPage("/sport/index");
  expect(listed.page).toMatchObject({ type: "listing", fields: { slug: "sport", kind: "listing" }, head: { title: "Sport (listing)", noindex: true } });
  expect(listed.page?.queries?.stories?.items).toHaveLength(1);
  expect(listed.deps.some((tag) => tag.startsWith("l:"))).toBe(true);
});

test("ROUTE-2: a code page comes before an entry at its address; one whose found finds nothing leaves the address to the entry", async () => {
  // Written by the site's code, which no rule stops, so the order of the two can be seen.
  const here = await cms.create("landingPage", { title: "Weather index", path: "/weather/index" });
  await cms.publish(here);
  const before = await cms.fetchPage("/weather/index");
  expect(before.page).toMatchObject({ id: here, type: "landingPage" });
  // The fall-through depends on the listing's query, so a topic made later drops the cached page.
  const tags: string[] = [];
  const stop = cms.onInvalidate((event) => void tags.push(...event.tags));
  const weather = await cms.create("topic", { name: "Weather", slug: "weather" });
  await cms.publish(weather);
  stop();
  expect(reaches(before.deps, tags)).toBe(true);
  expect((await cms.fetchPage("/weather/index")).page).toMatchObject({ type: "listing", head: { title: "Weather (listing)" } });
  expect((await cms.fetchPage("/nothing/index")).page).toBeNull();
  expect((await cms.fetchPage("/search/more")).page).toBeNull();
});

test("ROUTE-2: a person can't save a page at an address a code page answers, nor a redirect from one; a redirect can lead to one", async () => {
  const ada = cms.as({ id: "ada" });
  expect(await refused(ada.create("landingPage", { title: "Find", path: "/search" }))).toEqual([{ path: "path", message: "is the address of a page built into the site (Search)" }]);
  expect(await refused(ada.create("landingPage", { title: "Sport", path: "/sport/index" }))).toEqual([{ path: "path", message: "is the address of a page built into the site (Topic listing)" }]);
  // Where its found finds nothing, the address is free.
  expect(await refused(ada.create("landingPage", { title: "Rain", path: "/rain/index" }))).toBe("written");

  expect(await cms.redirects.add("/search", "/sport/index")).toEqual({ ok: false, problem: "/search is a page built into the site, which always comes first." });
  const to = await cms.redirects.add("/find", "/search");
  expect(to).toMatchObject({ ok: true, redirect: { path: "/find", url: "/search" } });
  expect(await cms.redirects.resolve("/find")).toBe("/search");
});

test("ROUTE-2: a link to a code page is stored by its name and drawn to its address", async () => {
  const id = await cms.create("landingPage", { title: "Links", path: "/links", to: { type: "code", page: "search" } });
  await cms.publish(id);
  expect((await cms.fetchPage("/links")).page?.fields.to).toEqual({ type: "code", page: "search", href: "/search" });
});

test("ROUTE-2: the site names each stored page at an address a code page answers, and won't start with one", async () => {
  // /weather/index, written by the site's code before its topic was made, is now under the listing.
  expect(await codePageClashes(db, cms)).toEqual(['/weather/index (a page of "landingPage", and the code page "listing")']);
  expect(await codePageClashes(db, { config: defineConfig({ types: [topic, story], pages: [landing], components: [] }), fetchPage: cms.fetchPage })).toEqual([]);
});
