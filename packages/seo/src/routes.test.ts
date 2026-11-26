import { afterAll, beforeAll, expect, test } from "bun:test";
import { defineConfig, f, page, type } from "@cms/core";
import { createCms, type Cms } from "@cms/core/server";
import { snapshotOf } from "@cms/core/migrate";
import { syncSchema } from "@cms/core/sync";
import { createTestDb, type TestDb } from "@cms/core/testing";
import { seo } from "./plugin";
import { seoRoutes } from "./routes";

const note = type("note", { title: f.text({ required: true }), slug: f.text({ required: true }), postedOn: f.date(), summary: f.text() });
const story = page("story", { route: "/stories/:slug", fields: { title: f.text({ required: true }), publishedAt: f.datetime() }, allow: [] });
const landing = page("landing", { route: "/*path", fields: { title: f.text({ required: true }) }, allow: [] });
const config = defineConfig({ types: [note], pages: [story, landing], plugins: [seo()] });

let db: TestDb;
let cms: Cms;
const call = async (path: string, canonical?: (path: string) => string) => {
  const route = seoRoutes(
    { cms: Promise.resolve(cms) },
    {
      origin: "https://example.com",
      ...(canonical ? { canonical } : {}),
      feeds: [
        { path: "/stories.xml", type: "story", title: "Stories", fields: { title: "title", date: "publishedAt" }, limit: 2 },
        { path: "/notes.xml", type: "note", format: "atom", title: "Notes", fields: { title: "title", date: "postedOn", summary: "summary" }, select: ["slug"], link: (entry) => `/notes/${String(entry.slug)}` },
      ],
    },
  );
  const response = await route({ request: new Request(`http://localhost${path}`) } as never, () => Promise.resolve(new Response("next")));
  return { type: response.headers.get("content-type"), body: await response.text() };
};

beforeAll(async () => {
  // Keyed by the schema, so a change to it builds a new template (TEST-3).
  db = await createTestDb({ template: { key: JSON.stringify(snapshotOf(config)), build: async (raw) => void (await syncSchema(raw, config)) } });
  cms = createCms({ config, db });
  for (const [slug, publishedAt] of [["a", "2026-01-01T09:00:00Z"], ["b", "2026-03-01T09:00:00Z"], ["c", "2026-02-01T09:00:00Z"]] as const) {
    await cms.publish(await cms.create("story", { title: `Story ${slug}`, path: `/stories/${slug}`, publishedAt, blocks: [] }));
  }
  await cms.publish(await cms.create("landing", { title: "Home", path: "/", blocks: [] }));
  await cms.publish(await cms.create("landing", { title: "Thanks", path: "/thanks", seoNoindex: true, blocks: [] }));
  await cms.create("landing", { title: "Draft", path: "/draft", blocks: [] });
  await cms.publish(await cms.create("note", { title: "On tides", slug: "tides", postedOn: "2026-04-02", summary: "High & low." }));
  await cms.publish(await cms.create("note", { title: "Undated", slug: "undated" }));
});
afterAll(() => db.close());

test("PLAT-10: the sitemap lists every published page of every page type, but not drafts or pages hidden from search", async () => {
  const { type: contentType, body } = await call("/sitemap.xml");
  expect(contentType).toBe("application/xml; charset=utf-8");
  const urls = [...body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]).sort();
  expect(urls).toEqual(["https://example.com/", "https://example.com/stories/a", "https://example.com/stories/b", "https://example.com/stories/c"]);
  expect((await call("/robots.txt")).body).toContain("Sitemap: https://example.com/sitemap.xml");
});

test("SEO-6: the sitemap's addresses take the shape a site gives its canonical addresses", async () => {
  const { body } = await call("/sitemap.xml", (path) => (path === "/" ? "/" : `${path}/`));
  expect([...body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]).sort()).toEqual(["https://example.com/", "https://example.com/stories/a/", "https://example.com/stories/b/", "https://example.com/stories/c/"]);
});

test("PLAT-10: a feed of any type, page type or not, newest first, in RSS or Atom", async () => {
  const stories = await call("/stories.xml");
  expect(stories.type).toBe("application/rss+xml; charset=utf-8");
  expect([...stories.body.matchAll(/<item><title>([^<]+)/g)].map((match) => match[1])).toEqual(["Story b", "Story c"]);
  expect(stories.body).toContain("<link>https://example.com/stories/b</link>");
  const notes = await call("/notes.xml");
  expect(notes.type).toBe("application/atom+xml; charset=utf-8");
  // An entry without a date isn't listed by date.
  expect(notes.body.match(/<entry>/g)).toHaveLength(1);
  expect(notes.body).toContain('<link href="https://example.com/notes/tides"/><updated>2026-04-02T00:00:00.000Z</updated><summary>High &amp; low.</summary>');
  expect((await call("/elsewhere")).body).toBe("next");
});
