import { afterAll, beforeAll, expect, test } from "bun:test";
import { applyMigration, readMeta, writeMeta } from "../migrate/runner";
import { snapshotOf, type Snapshot } from "../migrate/snapshot";
import { config, setup } from "../test/fixture";

let ctx: Awaited<ReturnType<typeof setup>>;
beforeAll(async () => {
  ctx = await setup();
});
afterAll(() => ctx.raw.close());

const draftRows = async (id: string) => (await ctx.db.query(`select 1 from "cms_t_product" where entry_id = $1 and stage = 'draft'`, [id])).rows.length;
const draftRefs = async (id: string) => (await ctx.db.query(`select 1 from cms_refs where source_id = $1 and stage = 'draft'`, [id])).rows.length;

async function publishedProduct(name: string) {
  const { cms } = ctx;
  const category = await cms.create("category", { name: `${name} shelf` });
  await cms.publish(category);
  const id = await cms.create("product", { name, price: 10, category });
  await cms.publish(id);
  return { id, category };
}

test("CHANGED-1: a saved draft equal to what is published isn't kept, with its references, and the entry has no unpublished changes", async () => {
  const { cms } = ctx;
  const { id, category } = await publishedProduct("Kettle");
  await cms.save(id, { name: "Kettle, steel", price: 10, category });
  expect(await cms.hasDraft(id)).toBe(true);
  expect((await cms.status("product", [id]))[id]).toEqual({ published: true, draft: true });

  // Changed back: the same as published, so the draft goes.
  await cms.save(id, { name: "Kettle", price: 10, category });
  expect(await cms.hasDraft(id)).toBe(false);
  expect(await draftRows(id)).toBe(0);
  expect(await draftRefs(id)).toBe(0);
  expect((await cms.status("product", [id]))[id]).toEqual({ published: true, draft: false });
  expect(await cms.get(id)).toMatchObject({ stage: "published", data: { name: "Kettle", price: 10, category } });

  // An empty value and a missing one are the same, as the diff reads them.
  await cms.save(id, { name: "Kettle", price: 10, category, related: [] });
  expect(await cms.hasDraft(id)).toBe(false);
});

test("CHANGED-1: a new entry keeps its draft, as nothing is published", async () => {
  const id = await ctx.cms.create("category", { name: "Unshelved" });
  await ctx.cms.save(id, { name: "Unshelved" });
  expect(await ctx.cms.hasDraft(id)).toBe(true);
});

test("CHANGED-6: a draft taken back to what is published leaves the entry's last-changed time as it was before that draft", async () => {
  const { cms } = ctx;
  const { id, category } = await publishedProduct("Toaster");
  const before = (await cms.get(id))!.updatedAt;
  await cms.save(id, { name: "Toaster, chrome", price: 10, category });
  await cms.save(id, { name: "Toaster, chrome and red", price: 10, category });
  expect((await cms.get(id))!.updatedAt).not.toBe(before);
  await cms.save(id, { name: "Toaster", price: 10, category });
  expect(await cms.hasDraft(id)).toBe(false);
  expect((await cms.get(id))!.updatedAt).toBe(before);
  // A draft that stays is a change, with its own time.
  await cms.save(id, { name: "Toaster, toasted", price: 10, category });
  expect((await cms.get(id))!.updatedAt).not.toBe(before);
});

test("CHANGED-3: publishing with nothing changed does nothing and records no version", async () => {
  const { cms } = ctx;
  const { id, category } = await publishedProduct("Teapot");
  await cms.save(id, { name: "Teapot", price: 10, category });
  expect(await cms.publish(id)).toBe(false);
  expect((await cms.versions(id)).map((version) => version.kind)).toEqual(["published"]);
});

test("CHANGED-4: the migration to system 13 clears every draft equal to its published version, once, and keeps the others", async () => {
  const { cms, db } = ctx;
  const same = await publishedProduct("Mug");
  const changed = await publishedProduct("Cup");
  await cms.save(changed.id, { name: "Cup, blue", price: 10, category: changed.category });
  // A draft row as one saved before CHANGED-1: a copy of the published row, with its references.
  for (const table of ['"cms_t_product"', "cms_refs"]) {
    const key = table === "cms_refs" ? "source_id" : "entry_id";
    const columns = (await db.query<{ name: string }>(`select column_name as name from information_schema.columns where table_name = $1 and column_name <> 'stage' and is_generated = 'NEVER'`, [table.replaceAll('"', "")])).rows.map((row) => `"${row.name}"`);
    await db.query(`insert into ${table} (stage, ${columns.join(", ")}) select 'draft', ${columns.join(", ")} from ${table} where ${key} = $1 and stage = 'published'`, [same.id]);
  }
  expect(await cms.hasDraft(same.id)).toBe(true);
  const current = (await readMeta<Snapshot>(db, "snapshot"))!;
  await writeMeta(db, "snapshot", { ...current, system: 12 });
  await applyMigration(db, { id: "changed-4", sql: [], renames: { types: {}, fields: {} }, needsTransform: {}, snapshot: snapshotOf(config) }, { config, record: false });
  expect(await cms.hasDraft(same.id)).toBe(false);
  expect(await draftRefs(same.id)).toBe(0);
  expect(await cms.hasDraft(changed.id)).toBe(true);
  expect((await readMeta<Snapshot>(db, "snapshot"))!.system).toBeGreaterThanOrEqual(13);
});
