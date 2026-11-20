import { afterAll, beforeAll, expect, test } from "bun:test";
import { setup } from "../test/fixture";

let ctx: Awaited<ReturnType<typeof setup>>;
beforeAll(async () => {
  ctx = await setup();
});
afterAll(() => ctx.raw.close());

test("ACCESS-4: picker search is one statement with a limit, matching any text field, case aside, and % and _ as themselves", async () => {
  const { cms, log } = ctx;
  for (const [id, name, slug] of [["s1", "Blue Lamp", "lamp-blue"], ["s2", "Red lamp", "lamp-red"], ["s3", "Rug", "rug"], ["s4", "50% off lamp", "sale"]] as const) await cms.create("category", { name, slug }, { id });
  log.reset();
  expect((await cms.search("category", "LAMP")).map((entry) => entry.id)).toEqual(["s1", "s2", "s4"]);
  expect(log.count).toBe(1);
  expect((await cms.search("category", "lamp", 2)).map((entry) => entry.label)).toEqual(["Blue Lamp", "Red lamp"]);
  expect((await cms.search("category", "red")).map((entry) => [entry.label, entry.detail])).toEqual([["Red lamp", "lamp-red"]]);
  expect((await cms.search("category", "50%")).map((entry) => entry.id)).toEqual(["s4"]);
  expect((await cms.search("category", "_")).map((entry) => entry.id)).toEqual([]);
  // A picker opens with nothing typed yet: the first entries, up to the limit.
  expect((await cms.search("category", "", 3)).map((entry) => entry.id)).toEqual(["s1", "s2", "s3"]);
  expect((await cms.search("category", "  ")).map((entry) => entry.id)).toHaveLength(4);
  // A draft is searched as it is now.
  await cms.save("s3", { name: "Rug, now a lamp" });
  expect((await cms.search("category", "lamp")).map((entry) => entry.id)).toContain("s3");
});
