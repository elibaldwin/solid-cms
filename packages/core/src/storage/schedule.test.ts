import { afterAll, beforeAll, expect, test } from "bun:test";
import type { InvalidationEvent } from "../cache/invalidation";
import { setup } from "../test/fixture";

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
