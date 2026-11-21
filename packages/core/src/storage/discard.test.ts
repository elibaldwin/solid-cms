import { afterAll, beforeAll, expect, test } from "bun:test";
import type { Db, Queryable } from "../db/types";
import { createCms } from "../server";
import { config, setup } from "../test/fixture";

let ctx: Awaited<ReturnType<typeof setup>>;
beforeAll(async () => {
  ctx = await setup();
});
afterAll(() => ctx.raw.close());

const draftRefs = async (id: string) =>
  (await ctx.db.query<{ site: string; path: string; target_id: string }>(`select site, path, target_id from cms_refs where source_id = $1 and stage = 'draft' order by path, position`, [id])).rows;
const scheduleRows = async (id: string) => (await ctx.db.query<{ action: string }>(`select action from cms_schedule where entry_id = $1 order by action`, [id])).rows.map((row) => row.action);

/** A published product, then a draft of it pointing at other entries, with a publish and an unpublish scheduled. */
async function scheduledDraft(name: string) {
  const { cms } = ctx;
  const first = await cms.create("category", { name: `First ${name}` });
  const second = await cms.create("category", { name: `Second ${name}` });
  const other = await cms.create("product", { name: `Other ${name}` });
  for (const id of [first, second, other]) await cms.publish(id);
  const id = await cms.create("product", { name, category: first });
  await cms.publish(id);
  const draft = { name: `${name}, revised`, price: 12, category: second, related: [other] };
  await cms.save(id, draft);
  await cms.schedule(id, "publish", "2030-03-20T10:00:00Z");
  await cms.schedule(id, "unpublish", "2030-06-01T10:00:00Z");
  return { id, draft };
}

test("SCHED-5: discarding a draft removes its scheduled publish in the same transaction, and keeps a scheduled unpublish", async () => {
  const { cms } = ctx;
  const { id } = await scheduledDraft("Lamp");
  const discarded = await cms.discard(id);
  expect(discarded?.schedules.map((item) => [item.action, item.at])).toEqual([["publish", "2030-03-20T10:00:00.000Z"]]);
  expect(await scheduleRows(id)).toEqual(["unpublish"]);
  expect((await cms.scheduled({ entry: id })).map((item) => item.action)).toEqual(["unpublish"]);
});

test("SCHED-5: a discard that fails partway leaves the draft and its schedule as they were", async () => {
  const { id, draft } = await scheduledDraft("Chair");
  // The draft's row can't be deleted: everything the discard did before it is rolled back with it.
  const failing = (tx: Queryable): Queryable => ({
    ...tx,
    query: (sql, params) => (sql.trim().startsWith(`delete from "cms_t_product" where entry_id = $1 and stage = 'draft'`) ? Promise.reject(new Error("The disk is full.")) : tx.query(sql, params)),
  });
  const db: Db = { ...ctx.raw, transaction: (fn) => ctx.raw.transaction((tx) => fn(failing(tx))) };
  await expect(createCms({ config, db }).discard(id)).rejects.toThrow("The disk is full.");
  expect((await ctx.cms.get(id))?.data).toEqual(draft);
  expect(await scheduleRows(id)).toEqual(["publish", "unpublish"]);
  expect((await ctx.cms.versions(id)).map((version) => version.kind)).toEqual(["published"]);
});

test("SCHED-5: deleting an entry removes its schedules with it", async () => {
  const { cms } = ctx;
  const id = await cms.create("category", { name: "Gone soon" });
  await cms.schedule(id, "publish", "2030-01-01T00:00:00Z");
  await cms.delete(id);
  expect(await scheduleRows(id)).toEqual([]);
  expect((await cms.scheduled()).filter((item) => item.entry === id)).toEqual([]);
});

test("UNDO-2: a discarded draft is kept as a version, and restoring it gives back the same draft and references", async () => {
  const { cms } = ctx;
  const { id, draft } = await scheduledDraft("Desk");
  const refs = await draftRefs(id);
  expect(refs.map((ref) => ref.target_id)).toHaveLength(2);
  const discarded = await cms.discard(id);
  expect((await cms.get(id))?.stage).toBe("published");
  expect(await draftRefs(id)).toEqual([]);
  const versions = await cms.versions(id);
  expect(versions.map((version) => version.kind)).toEqual(["published", "discarded"]);
  expect(versions.at(-1)!.version).toBe(discarded!.version);
  expect(await cms.version(id, discarded!.version)).toEqual(draft);

  // Restored like any version: the draft is back, with the same references, and nothing more is kept.
  expect(await cms.restore(id, discarded!.version)).toBeNull();
  expect(await cms.get(id)).toMatchObject({ stage: "draft", data: draft });
  expect(await draftRefs(id)).toEqual(refs);
  expect((await cms.versions(id)).map((version) => version.kind)).toEqual(["published", "discarded"]);
});

test("UNDO-3: restoring a version keeps the draft it replaces as a version first", async () => {
  const { cms } = ctx;
  const id = await cms.create("category", { name: "One" });
  await cms.publish(id);
  await cms.save(id, { name: "Two, unpublished" });
  const replaced = await cms.restore(id, 1);
  expect(replaced).toBe(2);
  expect((await cms.get(id))?.data).toEqual({ name: "One" });
  expect((await cms.versions(id)).map((version) => [version.version, version.kind])).toEqual([[1, "published"], [2, "replaced"]]);
  expect(await cms.version(id, 2)).toEqual({ name: "Two, unpublished" });
  // The replaced draft comes back the same way.
  await cms.restore(id, 2);
  expect((await cms.get(id))?.data).toEqual({ name: "Two, unpublished" });
});

test("SCHED-1: a scheduled change can be moved, done now, and retried after it failed", async () => {
  const { cms } = ctx;
  const id = await cms.create("category", { name: "Soon" });
  const item = await cms.schedule(id, "publish", "2030-01-01T00:00:00Z");
  await cms.reschedule(item, "2031-02-02T10:00:00Z");
  expect((await cms.scheduled({ entry: id })).map((each) => [each.action, each.at])).toEqual([["publish", "2031-02-02T10:00:00.000Z"]]);
  expect(await cms.runNow(item)).toEqual({ ok: true, error: null });
  expect((await cms.get(id))?.published).toBe(true);
  expect(await cms.scheduled({ entry: id })).toEqual([]);

  // A product pointing at an unpublished category can't be published: done now, it fails and stays, with why.
  const category = await cms.create("category", { name: "Hidden" });
  const product = await cms.create("product", { name: "Stool", category });
  const failing = await cms.schedule(product, "publish", "2030-01-01T00:00:00Z");
  const failed = await cms.runNow(failing);
  expect(failed.ok).toBe(false);
  expect((await cms.scheduled({ entry: product }))[0]?.error).toContain("points at unpublished entry");
  // Once what it needed is published, retrying it does it.
  await cms.publish(category);
  expect(await cms.runNow(failing)).toEqual({ ok: true, error: null });
  expect((await cms.get(product))?.published).toBe(true);
  // Moved, a failed change is tried again when its new time comes.
  const unpublish = await cms.schedule(product, "unpublish", "2030-01-01T00:00:00Z");
  await ctx.db.query("update cms_schedule set error = 'It went wrong.' where id = $1", [unpublish]);
  await cms.reschedule(unpublish, "2032-01-01T00:00:00Z", "unpublish");
  expect((await cms.scheduled({ entry: product }))[0]).toMatchObject({ at: "2032-01-01T00:00:00.000Z", error: null });
});

test("SCHED-4: a scheduled publish publishes the draft as it is when its time comes, with the edits made after it was scheduled", async () => {
  const { cms } = ctx;
  const id = await cms.create("category", { name: "As scheduled" });
  await cms.schedule(id, "publish", "2030-01-01T00:00:00Z");
  await cms.save(id, { name: "Edited after scheduling" });
  expect((await cms.runScheduled(new Date("2030-01-01T00:00:01Z"))).filter((item) => item.entry === id).map((item) => item.ok)).toEqual([true]);
  expect((await cms.get(id, "published"))?.data).toEqual({ name: "Edited after scheduling" });
});
