import { afterAll, beforeAll, expect, test } from "bun:test";
import type { InvalidationEvent } from "../cache/invalidation";
import type { Db } from "../db/types";
import { createCms } from "../server";
import { config, setup } from "../test/fixture";
import { CLAIM_MS } from "./schedule";

let ctx: Awaited<ReturnType<typeof setup>>;
beforeAll(async () => {
  ctx = await setup();
});
afterAll(() => ctx.raw.close());

test("PLAT-12: a scheduled publish and unpublish happen when their time comes, with the usual invalidation", async () => {
  const { cms } = ctx;
  const events: InvalidationEvent[] = [];
  const stop = cms.onInvalidate((event) => void events.push(event));
  const id = await cms.create("category", { name: "Spring", slug: "spring-plat12" });
  const old = await cms.create("category", { name: "Winter", slug: "winter-plat12" });
  await cms.publish(old);
  const at = new Date("2027-03-20T10:00:00Z");
  const publish = await cms.schedule(id, "publish", at);
  await cms.schedule(old, "unpublish", "2027-03-20T10:00:00Z");
  // Soonest first, for one entry or all of them.
  expect((await cms.scheduled({ entry: id })).map((item) => [item.id, item.action, item.at])).toEqual([[publish, "publish", "2027-03-20T10:00:00.000Z"]]);
  expect((await cms.scheduled()).filter((item) => [id, old].includes(item.entry)).map((item) => item.action).sort()).toEqual(["publish", "unpublish"]);

  // Nothing happens before the time.
  expect(await cms.runScheduled(new Date("2027-03-20T09:59:59Z"))).toEqual([]);
  expect((await cms.get(id))!.published).toBe(false);

  events.length = 0;
  const done = await cms.runScheduled(new Date("2027-03-20T10:00:00Z"));
  expect(done.filter((item) => [id, old].includes(item.entry)).map((item) => [item.entry, item.action, item.ok])).toEqual(expect.arrayContaining([[id, "publish", true], [old, "unpublish", true]]));
  expect((await cms.get(id))!.published).toBe(true);
  expect((await cms.get(old))!.published).toBe(false);
  expect(events.map((event) => event.reason).sort()).toEqual(["publish", "unpublish"]);
  // Done means gone from the list, and running again does nothing.
  expect(await cms.scheduled({ entry: id })).toEqual([]);
  expect(await cms.runScheduled(new Date("2027-03-21T00:00:00Z"))).toEqual([]);
  stop();
});

test("PLAT-12: a scheduled change that can't be done stays listed with the reason, and can be taken off", async () => {
  const { cms } = ctx;
  // A product pointing at an unpublished category can't be published.
  const category = await cms.create("category", { name: "Hidden", slug: "hidden-plat12" });
  const product = await cms.create("product", { name: "Lamp", price: 20, category });
  await cms.schedule(product, "publish", "2027-01-01T00:00:00Z");
  const [failed] = await cms.runScheduled(new Date("2027-01-01T00:00:01Z"));
  expect(failed).toMatchObject({ entry: product, ok: false });
  const [listed] = await cms.scheduled({ entry: product });
  expect(listed!.error).toContain("points at unpublished entry");
  // A failed one isn't tried again on its own.
  expect(await cms.runScheduled(new Date("2027-01-02T00:00:00Z"))).toEqual([]);
  await cms.unschedule(listed!.id);
  expect(await cms.scheduled({ entry: product })).toEqual([]);
  // A change can't be scheduled for an entry that isn't there, or at no time at all.
  await expect(cms.schedule("no-such-entry", "publish", new Date())).rejects.toThrow();
  await expect(cms.schedule(product, "publish", "not a date")).rejects.toThrow("valid time");
});

test("SAFE-7: a run that dies partway through a scheduled publish leaves it scheduled, and the next run does it", async () => {
  const { cms, raw } = ctx;
  const id = await cms.create("category", { name: "Autumn", slug: "autumn-safe7" });
  await cms.schedule(id, "publish", "2027-09-01T00:00:00Z");
  // A database that goes away as soon as the run has claimed its change: the process died there.
  let gone = false;
  const dying: Db = {
    ...raw,
    async query(sql, params) {
      if (gone) throw new Error("The connection dropped.");
      const result = await raw.query(sql, params);
      if (/^\s*(delete|update)\s+(from\s+)?cms_schedule/i.test(sql)) gone = true;
      return result as never;
    },
    transaction: (fn) => (gone ? Promise.reject(new Error("The connection dropped.")) : raw.transaction(fn)),
  };
  const at = new Date("2027-09-01T00:00:01Z");
  await expect(createCms({ config, db: dying }).runScheduled(at)).rejects.toThrow("The connection dropped.");
  expect(gone).toBe(true);
  expect((await cms.get(id))!.published).toBe(false);
  expect((await cms.scheduled({ entry: id })).map((item) => [item.action, item.error])).toEqual([["publish", null]]);
  // Another run while the claim holds leaves it alone; once it runs out, the change is done.
  expect((await cms.runScheduled(new Date(at.getTime() + 1000))).filter((item) => item.entry === id)).toEqual([]);
  const later = await cms.runScheduled(new Date(at.getTime() + CLAIM_MS + 1000));
  expect(later.filter((item) => item.entry === id).map((item) => item.ok)).toEqual([true]);
  expect((await cms.get(id))!.published).toBe(true);
  expect(await cms.scheduled({ entry: id })).toEqual([]);
});

test("SCHED-6: a time that has passed isn't scheduled, nor moved to; a minute's grace allows for clocks", async () => {
  const { cms } = ctx;
  const id = await cms.create("category", { name: "Past", slug: "past-sched6" });
  await expect(cms.schedule(id, "publish", new Date(Date.now() - 5 * 60_000))).rejects.toMatchObject({ issues: [{ path: "at", message: "Pick a time in the future." }] });
  expect(await cms.scheduled({ entry: id })).toEqual([]);
  await cms.schedule(id, "publish", new Date(Date.now() - 30_000));
  const [item] = await cms.scheduled({ entry: id });
  await expect(cms.reschedule(item!.id, new Date("2020-01-01T00:00:00Z"))).rejects.toMatchObject({ issues: [{ message: "Pick a time in the future." }] });
  await cms.unschedule(item!.id);
});

test("SCHED-7: an entry has one scheduled publish and one unpublish; scheduling another replaces the one that stands", async () => {
  const { cms } = ctx;
  const id = await cms.create("category", { name: "Once", slug: "once-sched7" });
  const first = await cms.schedule(id, "publish", "2030-03-20T09:00:00Z");
  const again = await cms.schedule(id, "publish", "2030-04-01T09:00:00Z");
  const off = await cms.schedule(id, "unpublish", "2030-06-21T09:00:00Z");
  expect(again).toBe(first);
  expect((await cms.scheduled({ entry: id })).map((item) => [item.id, item.action, item.at])).toEqual([
    [first, "publish", "2030-04-01T09:00:00.000Z"],
    [off, "unpublish", "2030-06-21T09:00:00.000Z"],
  ]);
  // Moved to the other action, it replaces that one too.
  await cms.reschedule(off, "2030-05-01T09:00:00Z", "publish");
  expect((await cms.scheduled({ entry: id })).map((item) => [item.id, item.action])).toEqual([[off, "publish"]]);
  // Two at once still leave one.
  await Promise.all([cms.schedule(id, "unpublish", "2030-07-01T09:00:00Z"), cms.schedule(id, "unpublish", "2030-08-01T09:00:00Z")]);
  expect((await cms.scheduled({ entry: id })).filter((item) => item.action === "unpublish")).toHaveLength(1);
});
