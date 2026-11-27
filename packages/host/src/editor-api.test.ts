import { defineConfig, f, page, type } from "@cms/core";
import { createAssetLibrary, fileStorage, sharpTransformer } from "@cms/core/assets";
import { createCms, type Cms } from "@cms/core/server";
import { syncSchema } from "@cms/core/sync";
import { createTestDb, type TestDb } from "@cms/core/testing";
import { EDITOR_CALLS, EDITOR_HEADER } from "@cms/editor/calls";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { createEditorApi, type ServerEditorApi } from "./editor-api";
import { editorRoutes } from "./routes";
import type { Site } from "./site";

// TEST-1 and ACCESS-2: the host's editor API against a real database.
const category = type("category", { name: f.text({ required: true }) });
const product = type("product", { name: f.text({ required: true }), category: f.ref(category, { select: { name: true } }) });
const landing = page("landingPage", { route: "/*path", fields: { title: f.text({ required: true }) }, allow: [] });
const config = defineConfig({ types: [category, product], pages: [landing] });

let db: TestDb;
let cms: Cms;
let dir: string;
let site: Site;
const as = (user: { id: string; role?: string } | null): ServerEditorApi => createEditorApi({ config, site, currentUser: () => user, previewSecret: "test-secret" });
beforeAll(async () => {
  db = await createTestDb();
  await syncSchema(db, config);
  cms = createCms({ config, db });
  dir = await mkdtemp(join(tmpdir(), "host-editor-api-"));
  const assets = createAssetLibrary({ cms, storage: fileStorage({ dir, baseUrl: "/media" }), transformer: sharpTransformer() });
  site = { cms: Promise.resolve(cms), assets: Promise.resolve(assets), pageCache: undefined as never, queryParams: () => ({}) };
});
afterAll(async () => {
  await db.close();
  await rm(dir, { recursive: true, force: true });
});

describe("ACCESS-2: no session, no editor", () => {
  test("every call the API has is on the list the route serves, and each refuses a caller with no user, changing nothing", async () => {
    const api = as(null);
    expect(Object.keys(api).toSorted()).toEqual(Object.keys(EDITOR_CALLS).toSorted());
    const asset = await cms.create("asset", { url: "/media/a.png", filename: "a.png", mime: "image/png" });
    for (const call of Object.keys(EDITOR_CALLS) as (keyof ServerEditorApi)[]) {
      const outcome = await (api[call] as (...args: unknown[]) => Promise<unknown>)(asset, { filename: "renamed.png" }, "x").then(
        (value) => ({ value }),
        (error: unknown) => ({ error: error instanceof Error ? error.message : String(error) }),
      );
      expect(outcome, call).toEqual({ error: "Sign in to use the editor." });
    }
    expect((await cms.get(asset))?.data.filename).toBe("a.png");
  });

  test("the route refuses a call with no session, without the editor's header, or of no known name", async () => {
    const route = editorRoutes({ config, site, previewSecret: "test-secret" });
    const call = async (path: string, user: { id: string } | null, headers: Record<string, string> = { [EDITOR_HEADER]: "1" }) => {
      const event = { request: new Request(`http://localhost${path}`, { method: "POST", headers, body: JSON.stringify({ args: [] }) }), locals: { user } };
      const response = (await route(event as never, async () => new Response("next"))) as Response;
      return { status: response.status, body: await response.text() };
    };
    expect(await call("/admin/api/listPages", null)).toMatchObject({ status: 401 });
    expect(await call("/admin/api/listPages", { id: "ada" }, {})).toMatchObject({ status: 400 });
    expect(await call("/admin/api/dropEverything", { id: "ada" })).toMatchObject({ status: 404 });
    expect(await call("/admin/api/listPages", { id: "ada" })).toEqual({ status: 200, body: JSON.stringify({ value: [] }) });
  });
});

describe("TEST-1: the editor API", () => {
  test("a save names the revision it started from: a stale one is a conflict, not an overwrite", async () => {
    const ada = as({ id: "ada" });
    const made = await ada.createEntry("category", { name: "Mugs" });
    if (!made.ok) throw new Error("not created");
    const loaded = (await ada.loadEntry(made.id))!;
    const first = await ada.saveDraft(made.id, { name: "Mugs, by Ada" }, loaded.revision);
    expect(first).toMatchObject({ ok: true });
    expect(await ada.saveDraft(made.id, { name: "Mugs, by Grace" }, loaded.revision)).toMatchObject({ ok: false, conflict: true });
    expect((await ada.loadEntry(made.id))?.data.name).toBe("Mugs, by Ada");
  });

  test("a publish that points at something unpublished is refused with the place it points from, and saves the draft first", async () => {
    const ada = as({ id: "ada" });
    const hidden = await ada.createEntry("category", { name: "Hidden" });
    const lamp = await ada.createEntry("product", { name: "Lamp" });
    if (!hidden.ok || !lamp.ok) throw new Error("not created");
    const refused = await ada.publishEntry(lamp.id, { name: "Lamp", category: hidden.id });
    expect(refused).toMatchObject({ ok: false, issues: [{ path: "category", message: "points at something that isn't published yet" }] });
    expect((await ada.loadEntry(lamp.id))?.data.category).toBe(hidden.id);
  });

  test("pages list with their titles and paths, and an asset is renamed by a signed-in user", async () => {
    const ada = as({ id: "ada" });
    const made = await ada.createPage("landingPage", { title: "Home", path: "/" });
    expect(made).toMatchObject({ ok: true });
    expect((await ada.listPages()).map((each) => [each.title, each.path])).toEqual([["Home", "/"]]);
    const asset = await cms.create("asset", { url: "/media/b.png", filename: "b.png", mime: "image/png" });
    expect(await ada.updateAsset(asset, { filename: "b-renamed.png" })).toEqual({ ok: true });
    expect((await ada.loadAsset(asset))?.asset.filename).toBe("b-renamed.png");
  });
});

describe("BULK-3: deleting several at once", () => {
  const ada = () => as({ id: "ada" });
  test("one used only by others in the batch is deleted after them, whatever the order they were chosen in", async () => {
    const shelf = await cms.create("category", { name: "Shelf" });
    const jar = await cms.create("product", { name: "Jar", category: shelf });
    const result = await ada().deleteEntries([shelf, jar]);
    expect(result).toEqual({ deleted: [jar, shelf], kept: [], failed: [] });
    expect(await cms.get(shelf)).toBeNull();
  });

  test("one something outside the batch uses is kept, with what uses it; the rest are deleted", async () => {
    const used = await cms.create("category", { name: "Pantry" });
    const free = await cms.create("category", { name: "Spare" });
    const jar = await cms.create("product", { name: "Tin", category: used });
    const result = await ada().deleteEntries([used, free]);
    expect(result.deleted).toEqual([free]);
    expect(result.failed).toEqual([]);
    expect(result.kept).toEqual([{ id: used, type: "category", label: "Pantry", published: false, usage: { total: 1, byType: [{ type: "product", count: 1 }], usages: [expect.objectContaining({ id: jar })] } }]);
    expect(await cms.get(used)).not.toBeNull();
  });

  test("the warning's names, types and what is published come from describeEntries", async () => {
    const a = await cms.create("category", { name: "Alpha" });
    const b = await cms.create("product", { name: "Beta" });
    await cms.publish(b);
    expect(await ada().describeEntries([a, b, "missing"])).toEqual([
      { id: a, type: "category", label: "Alpha", published: false },
      { id: b, type: "product", label: "Beta", published: true },
    ]);
  });
});
