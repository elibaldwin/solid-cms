import { defineConfig, f, fragmentType, page, region, type Block } from "@cms/core";
import { createCms, ensureRegions, type Cms } from "@cms/core/server";
import { syncSchema } from "@cms/core/sync";
import { createTestDb, type TestDb } from "@cms/core/testing";
import { EDITOR_HEADER } from "@cms/editor/calls";
import { afterAll, beforeAll, expect, test } from "vitest";
import { createEditorApi } from "./editor-api";
import { editorRoutes } from "./routes";
import type { Site } from "./site";

const Text = { name: "Text", mode: "static" as const, props: { body: f.text({ required: true }) }, slots: {}, impl: null };
const Bar = { name: "Bar", mode: "static" as const, props: { tagline: f.text() }, slots: {}, impl: null };
const landing = page("landing", { route: "/*path", fields: { title: f.text({ required: true }) }, allow: ["Text"] });
const bare = page("bare", { route: "/bare/:slug", fields: { title: f.text({ required: true }) }, allow: ["Text"], regions: ["header"] });
const config = defineConfig({ types: [fragmentType()], pages: [landing, bare], components: [Text, Bar], layout: { regions: { header: region({ label: "Site header", component: "Bar" }), footer: region({ label: "Site footer", blocks: {} }) } } });
const bar = (tagline: string): Block => ({ id: "header", type: "Bar", props: { tagline } });
const text = (id: string, body: string): Block => ({ id, type: "Text", props: { body } });

let db: TestDb;
let cms: Cms;
let site: Site;
const api = () => createEditorApi({ config, site, currentUser: () => ({ id: "ada" }), previewSecret: "test-secret" });
beforeAll(async () => {
  db = await createTestDb();
  await syncSchema(db, config);
  cms = createCms({ config, db });
  site = { cms: Promise.resolve(cms), assets: Promise.resolve(undefined as never), pageCache: undefined as never, queryParams: () => ({}) };
  await ensureRegions(cms, config);
  await cms.save("region-header", { name: "Site header", blocks: [bar("Masthead")], params: [] });
  await cms.publish("region-header");
  await cms.save("region-header", { name: "Site header", blocks: [bar("Masthead, not published")], params: [] });
});
afterAll(() => db.close());

test("PREVIEW-1 and REGION-3: a page loads in the editor with each region its type draws, a region with unpublished changes as its draft, and says which those are", async () => {
  const home = await cms.create("landing", { title: "Home", path: "/", blocks: [text("p1", "Hello")] });
  const loaded = (await api().loadPage(home))!;
  expect(loaded.data.blocks).toEqual([text("p1", "Hello")]);
  // In the page editor the header shows what it will be (v6 section 2, row 8); the site still has the published one.
  expect(loaded.fragments["region-header"]).toMatchObject({ name: "Site header", stage: "draft", blocks: [bar("Masthead, not published")] });
  expect(loaded.fragments["region-footer"]).toMatchObject({ blocks: [] });
  expect(loaded.unpublishedRegions).toEqual(["header"]);
  await cms.publish(home);
  expect((await cms.fetchPage("/")).regions.header).toEqual([{ ...bar("Masthead"), id: "region-header__header" }]);
  // Resolving the content again after an edit keeps them.
  const again = await api().resolveContent("landing", { title: "Home", path: "/", blocks: [] }, home);
  expect(Object.keys(again.fragments).sort()).toEqual(["region-footer", "region-header"]);
  expect(again.fragments["region-header"]!.blocks).toEqual([bar("Masthead, not published")]);
  // A page type that leaves the footer out doesn't get it; a fragment, edited on its own canvas, gets none.
  const other = await cms.create("bare", { title: "Bare", path: "/bare/one", blocks: [] });
  expect(Object.keys((await api().loadPage(other))!.fragments)).toEqual(["region-header"]);
  expect((await api().loadPage("region-header"))!.fragments).toEqual({});
});

test("LAYOUT-1: the editor's API answers a delete of a region's fragment with a 409 and why, and the fragments list can leave the regions out", async () => {
  const route = editorRoutes({ config, site, previewSecret: "test-secret" });
  const event = { request: new Request("http://localhost/admin/api/deleteEntry", { method: "POST", headers: { [EDITOR_HEADER]: "1" }, body: JSON.stringify({ args: ["region-header"] }) }), locals: { user: { id: "ada" } } };
  const response = (await route(event as never, async () => new Response("next"))) as Response;
  expect(response.status).toBe(409);
  expect(((await response.json()) as { error: string }).error).toBe('"region-header" holds the Site header, which every page draws. It can be changed, but not deleted.');
  expect(await cms.get("region-header")).not.toBeNull();

  await cms.create("fragment", { name: "Promo", blocks: [], params: [] });
  const listed = await api().listEntries("fragment", { exclude: ["region-header", "region-footer"], page: 1, pageSize: 10 });
  expect(listed.rows.map((row) => row.values.name)).toEqual(["Promo"]);
  expect(listed.total).toBe(1);
  // The entry picker never offers a region's fragment as content to point at.
  const offered = await api().chooseEntries({ types: ["fragment"], page: 1, pageSize: 25 });
  expect(offered.rows.map((row) => row.label)).toEqual(["Promo"]);
  expect(offered.total).toBe(1);
});
