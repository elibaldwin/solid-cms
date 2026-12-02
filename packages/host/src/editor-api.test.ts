import { defineConfig, f, page, type, type Filter, type FilterCondition } from "@cms/core";
import { createAssetLibrary, fileStorage, sharpTransformer } from "@cms/core/assets";
import { createCms, type Cms } from "@cms/core/server";
import { syncSchema } from "@cms/core/sync";
import { createTestDb, type TestDb } from "@cms/core/testing";
import { EDITOR_CALLS, EDITOR_HEADER } from "@cms/editor/calls";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { createEditorApi, type ServerEditorApi } from "./editor-api";
import { editorRoutes } from "./routes";
import type { Site } from "./site";

// TEST-1 and ACCESS-2: the host's editor API against a real database.
const category = type("category", { name: f.text({ required: true }) });
const product = type("product", { name: f.text({ required: true }), category: f.ref(category, { select: { name: true } }), image: f.asset() });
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

describe("ASSET-5, ASSET-6, ASSET-8 and ASSET-10: the library's folders and filters", () => {
  const ada = () => as({ id: "ada" });
  const csv = new TextEncoder().encode("year,rate\n2026,4");
  const upload = async (name: string, folder: string) => (await site.assets).upload({ name, data: csv }, { folder });
  const paths = async () => (await ada().assetFolderTree()).folders.map((folder) => folder.path);
  const folderOf = async (id: string) => (await cms.get(id, "published"))!.data.folder;

  test("ASSET-10: a folder made on its own stays while it is empty, with the folders above it", async () => {
    expect(await ada().makeAssetFolder(" Kept / Empty ")).toEqual({ ok: true, path: "Kept/Empty" });
    expect((await ada().assetFolderTree()).folders).toEqual(expect.arrayContaining([{ path: "Kept", assets: 0 }, { path: "Kept/Empty", assets: 0 }]));
    expect(await ada().makeAssetFolder("Kept")).toEqual({ ok: false, issues: [{ path: "", message: "There is already a folder “Kept”." }] });
  });

  test("ASSET-5: moved assets keep their address, and the folder they left stays", async () => {
    const id = await upload("rates.csv", "Before");
    const url = (await cms.get(id))!.data.url;
    expect(await ada().moveAssets([id], "After/Deeper")).toEqual({ ok: true });
    expect(await folderOf(id)).toBe("After/Deeper");
    expect((await cms.get(id, "published"))!.data.url).toBe(url);
    expect(await paths()).toEqual(expect.arrayContaining(["Before", "After", "After/Deeper"]));
  });

  test("ASSET-6: a folder is renamed and moved with its assets and its folders, but not into itself or onto another", async () => {
    const top = await upload("plan.csv", "Trip");
    const inner = await upload("day.csv", "Trip/Day one");
    await ada().makeAssetFolder("Trip/Day two");
    expect(await ada().moveAssetFolder("Trip", "Archive/Trip 2026")).toEqual({ ok: true });
    expect([await folderOf(top), await folderOf(inner)]).toEqual(["Archive/Trip 2026", "Archive/Trip 2026/Day one"]);
    const now = await paths();
    expect(now).toEqual(expect.arrayContaining(["Archive", "Archive/Trip 2026", "Archive/Trip 2026/Day one", "Archive/Trip 2026/Day two"]));
    expect(now.filter((path) => path === "Trip" || path.startsWith("Trip/"))).toEqual([]);
    expect(await ada().moveAssetFolder("Archive", "Archive/Trip 2026/Inside")).toEqual({ ok: false, issues: [{ path: "", message: "Couldn't move a folder into itself." }] });
    await ada().makeAssetFolder("Spare");
    expect(await ada().moveAssetFolder("Spare", "Archive")).toEqual({ ok: false, issues: [{ path: "", message: "There is already a folder “Archive”." }] });
  });

  test("ASSET-6: only an empty folder is removed; one that isn't says what it holds", async () => {
    await upload("full.csv", "Full");
    await ada().makeAssetFolder("Full/Inner");
    expect(await ada().removeAssetFolder("Full")).toEqual({ ok: false, issues: [{ path: "", message: "“Full” holds 1 asset and 1 folder, so it can't be removed. Move them out first." }] });
    expect(await ada().removeAssetFolder("Full/Inner")).toEqual({ ok: true });
    expect(await paths()).not.toContain("Full/Inner");
    expect(await paths()).toContain("Full");
  });

  test("ASSET-8: the library filters by kind of file, alt text and size, held to a folder or everywhere", async () => {
    const make = (data: Record<string, unknown>) => cms.create("asset", { url: "/x", folder: "Kinds", ...data });
    const photo = await make({ filename: "photo.jpg", mime: "image/jpeg", alt: "A pier", size: 90_000, width: 1600, height: 900 });
    const sheet = await make({ filename: "sheet.csv", mime: "text/csv", size: 400 });
    const font = await make({ filename: "face.woff2", mime: "font/woff2", size: 20_000 });
    await make({ filename: "elsewhere.csv", mime: "text/csv", folder: "Other kinds" });
    const ids = async (filter: Filter, where: { folder?: string } = { folder: "Kinds" }) => (await ada().listAssets({ ...where, filter, page: 1, pageSize: 20 })).rows.map((row) => row.id).sort();
    const one = (column: string, op: FilterCondition["op"], value: FilterCondition["value"]): Filter => ({ match: "all", items: [{ column, op, value }] });
    expect(await ids(one("$kind", "anyOf", ["document"]))).toEqual([sheet]);
    expect(await ids(one("$kind", "anyOf", ["image", "other"]))).toEqual([photo, font].sort());
    expect(await ids(one("$hasAlt", "is", false))).toEqual([sheet, font].sort());
    expect(await ids(one("width", "after", 1000))).toEqual([photo]);
    expect(await ids(one("size", "before", 1000))).toEqual([sheet]);
    expect((await ids(one("$kind", "anyOf", ["document"]), {})).length).toBeGreaterThan(1);
  });
});

describe("TABLE-3, TABLE-6 and SEL-3: the lists' pages, names and deleting assets", () => {
  const ada = () => as({ id: "ada" });
  test("TABLE-3: a list gives up to 200 rows a page, and the server refuses more", async () => {
    const refused = "Ask for between 1 and 200 rows at a time.";
    await expect(ada().listView({ type: "product", page: 1, pageSize: 201 })).rejects.toThrow(refused);
    await expect(ada().listView({ page: 1, pageSize: 0 })).rejects.toThrow(refused);
    await expect(ada().listEntries("product", { page: 1, pageSize: 500 })).rejects.toThrow(refused);
    await expect(ada().listAssets({ page: 1, pageSize: 201 })).rejects.toThrow(refused);
    await expect(ada().listRedirects({ page: 1, pageSize: 201 })).rejects.toThrow(refused);
    await expect(ada().listView({ type: "product", page: 1, pageSize: 200 })).resolves.toMatchObject({ rows: expect.any(Array) });
  });

  test("TABLE-6: a reference column shows the name of what it refers to", async () => {
    const larder = await cms.create("category", { name: "Larder" });
    const jar = await cms.create("product", { name: "Labelled jar", category: larder });
    const list = await ada().listView({ type: "product", search: "Labelled jar", page: 1, pageSize: 25 });
    expect(list.rows.map((row) => [row.id, row.values.category])).toEqual([[jar, larder]]);
    expect(list.labels).toEqual({ [larder]: "Larder" });
  });

  test("SEL-3: assets are deleted several at once; one something refers to is kept with what refers to it, and each one deleted has its stored file removed", async () => {
    const library = await site.assets;
    const data = new TextEncoder().encode("a,b\n1,2");
    const [used, spare, other] = await Promise.all(["used.csv", "spare.csv", "other.csv"].map((name) => library.upload({ name, data })));
    const stored = async (id: string) => join(dir, String((await cms.get(id))!.data.storageKey));
    const files = { spare: await stored(spare!), other: await stored(other!), used: await stored(used!) };
    expect(Object.values(files).every((path) => existsSync(path))).toBe(true);
    const holder = await cms.create("product", { name: "Uses a file", image: used });
    const result = await ada().deleteAssets([spare!, used!, other!]);
    expect(result.deleted.sort()).toEqual([spare!, other!].sort());
    expect(result.failed).toEqual([]);
    expect(result.kept).toEqual([expect.objectContaining({ id: used, usage: expect.objectContaining({ total: 1, usages: [expect.objectContaining({ id: holder })] }) })]);
    expect([existsSync(files.spare), existsSync(files.other), existsSync(files.used)]).toEqual([false, false, true]);
    expect(await cms.get(spare!)).toBeNull();
  });
});

describe("CHOOSE-2 and CHOOSE-4: the entry picker's search", () => {
  const ada = () => as({ id: "ada" });
  test("a page of the types asked for, searched and paged on the server, each named as its type says", async () => {
    for (const name of ["Pick C", "Pick A", "Pick B"]) await cms.create("category", { name });
    const mug = await cms.create("product", { name: "Pick mug" });
    const first = await ada().chooseEntries({ types: ["category"], search: "pick", page: 1, pageSize: 2 });
    expect(first.total).toBe(3);
    // One type in the order of its name.
    expect(first.rows.map((row) => row.label)).toEqual(["Pick A", "Pick B"]);
    expect((await ada().chooseEntries({ types: ["category"], search: "pick", page: 2, pageSize: 2 })).rows.map((row) => row.label)).toEqual(["Pick C"]);
    // Every type only when every type is asked for.
    const both = await ada().chooseEntries({ types: ["category", "product"], search: "pick", page: 1, pageSize: 25 });
    expect(both.total).toBe(4);
    expect(both.rows.find((row) => row.id === mug)).toMatchObject({ type: "product", label: "Pick mug", published: false, draft: true, updatedAt: expect.any(String) });
    await expect(ada().chooseEntries({ types: ["category"], page: 1, pageSize: 201 })).rejects.toThrow("Ask for between 1 and 200 rows at a time.");
  });

  test("a page is found by its title or its address, and shows both", async () => {
    const made = await ada().createPage("landingPage", { title: "Picked page", path: "/picked/deep" });
    if (!made.ok) throw new Error("not created");
    for (const words of ["Picked page", "picked/deep"]) {
      const found = await ada().chooseEntries({ types: ["landingPage"], search: words, page: 1, pageSize: 25 });
      expect(found.rows.map((row) => [row.label, row.path, row.detail])).toEqual([["Picked page", "/picked/deep", "/picked/deep"]]);
    }
    await ada().deleteEntry(made.id);
  });

  test("CHOOSE-5: a search of several words finds what has all of them, in any order, in the name or the address", async () => {
    const made = await ada().createPage("landingPage", { title: "Public schools in Alabama", path: "/answers/schools/state/alabama" });
    if (!made.ok) throw new Error("not created");
    const other = await ada().createPage("landingPage", { title: "Public schools in Ohio", path: "/answers/schools/state/ohio" });
    if (!other.ok) throw new Error("not created");
    const picked = async (search: string) => (await ada().chooseEntries({ types: ["landingPage"], search, page: 1, pageSize: 25 })).rows.map((row) => row.label);
    expect(await picked("public schools in Alabama")).toEqual(["Public schools in Alabama"]);
    expect(await picked("alabama schools")).toEqual(["Public schools in Alabama"]);
    // A word of the name and a word of the address.
    expect(await picked("  ALABAMA   answers ")).toEqual(["Public schools in Alabama"]);
    expect((await picked("schools public")).sort()).toEqual(["Public schools in Alabama", "Public schools in Ohio"]);
    expect(await picked("alabama prisons")).toEqual([]);
    // Every list searches the same way.
    const listed = await ada().listView({ page: 1, pageSize: 25, search: "alabama schools" });
    expect(listed.rows.map((row) => row.id)).toEqual([made.id]);
    for (const id of [made.id, other.id]) await ada().deleteEntry(id);
  });
});

describe("DIFF-1, DIFF-2, DIFF-5 and DIFF-7: what changed, from what is stored", () => {
  test("the changes between the published version and the draft, both sides drawn from stored content without asking any host; any two versions compare", async () => {
    const api = as({ id: "editor", role: "admin" });
    const food = await cms.create("category", { name: "Food" });
    const tools = await cms.create("category", { name: "Tools" });
    await cms.publish(food);
    await cms.publish(tools);
    const made = await cms.create("product", { name: "Kettle", category: food });
    await cms.publish(made);
    await cms.save(made, { name: "Steel kettle", category: tools });
    await cms.publish(made);
    await cms.save(made, { name: "Steel kettle, large", category: tools });

    const fetched = vi.spyOn(globalThis, "fetch");
    try {
      const draft = (await api.entryChanges(made, { draw: true }))!;
      expect(draft.changes).toEqual([{ kind: "field", path: "name", label: "Name", change: { kind: "text", parts: [{ op: "same", text: "Steel kettle" }, { op: "in", text: ", large" }] } }]);
      // Nothing to draw for an entry with no page (DIFF-5).
      expect(draft.drawn).toBeUndefined();
      expect(draft.versions.map((version) => version.version)).toEqual([1, 2]);

      const history = (await api.entryChanges(made, { from: 1, to: 2 }))!;
      expect(history.changes).toEqual([
        { kind: "field", path: "name", label: "Name", change: { kind: "text", parts: [{ op: "out", text: "Kettle" }, { op: "in", text: "Steel kettle" }] } },
        { kind: "field", path: "category", label: "Category", change: { kind: "entries", before: [food], after: [tools] } },
      ]);
      expect(history.entries).toEqual({ [food]: "Food", [tools]: "Tools" });

      const home = await cms.create("landingPage", { title: "Home", path: "/home-diff", blocks: [] });
      await cms.publish(home);
      await cms.save(home, { title: "Home, new", path: "/home-diff", blocks: [] });
      const drawn = (await api.entryChanges(home, { draw: true }))!;
      expect(drawn.drawn?.before?.doc.fields.title).toBe("Home");
      expect(drawn.drawn?.after?.doc.fields.title).toBe("Home, new");
      expect(fetched).not.toHaveBeenCalled();
    } finally {
      fetched.mockRestore();
    }
  });
});
