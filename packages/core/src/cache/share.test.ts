import { afterAll, beforeAll, expect, test } from "bun:test";
import { createCms } from "../server";
import { type InvalidationEvent } from "./invalidation";
import { config, setup } from "../test/fixture";

let ctx: Awaited<ReturnType<typeof setup>>;
beforeAll(async () => {
  ctx = await setup();
});
afterAll(() => ctx.raw.close());

test("PG-7: a publish in one process is heard by the others on the same database, through NOTIFY", async () => {
  // Two servers on one database, as two processes would be.
  const one = createCms({ config, db: ctx.raw, shareInvalidations: true });
  const two = createCms({ config, db: ctx.raw, shareInvalidations: true });
  const alone = createCms({ config, db: ctx.raw });
  await Promise.all([one.listening, two.listening]);
  const heard: { by: string; event: InvalidationEvent }[] = [];
  one.onInvalidate((event) => void heard.push({ by: "one", event }));
  two.onInvalidate((event) => void heard.push({ by: "two", event }));
  alone.onInvalidate((event) => void heard.push({ by: "alone", event }));

  const id = await one.create("category", { name: "Shared", slug: "shared-pg7" });
  await one.publish(id);
  for (let wait = 0; wait < 50 && !heard.some((each) => each.by === "two"); wait++) await Bun.sleep(20);
  // The publishing process hears its own event once, the other hears it through Postgres, and a process that
  // doesn't share hears nothing it didn't do itself.
  expect(heard.filter((each) => each.by === "one").map((each) => each.event.reason)).toEqual(["publish"]);
  expect(heard.filter((each) => each.by === "two").map((each) => [each.event.reason, each.event.entry, each.event.tags.includes(id)])).toEqual([["publish", id, true]]);
  expect(heard.filter((each) => each.by === "alone")).toEqual([]);
});
