import { afterAll, beforeAll, expect, test } from "bun:test";
import { setup } from "../test/fixture";

let ctx: Awaited<ReturnType<typeof setup>>;
beforeAll(async () => {
  ctx = await setup();
  const day = (n: number) => Date.UTC(2024, 0, n);
  await ctx.cms.importEntries([
    { id: "cat-mugs", type: "category", data: { name: "Mugs" }, published: true, createdAt: day(1), updatedAt: day(2), publishedAt: day(1) },
    { id: "cat-cups", type: "category", data: { name: "Cups" }, published: true, createdAt: day(1), updatedAt: day(3), publishedAt: day(1) },
    { id: "cat-pots", type: "category", data: { name: "Pots" }, published: true, createdAt: day(1), updatedAt: day(4), publishedAt: day(1) },
    { id: "cat-bowls", type: "category", data: { name: "Bowls" }, published: true, createdAt: day(1), updatedAt: day(5), publishedAt: day(1) },
  ]);
});
afterAll(async () => {
  await ctx.raw.close();
});

test("HIST-3 and SMALL-17: an imported entry's content is timed when it last changed, in no version until something replaces it", async () => {
  const before = await ctx.cms.imported("cat-mugs");
  expect(before).toMatchObject({ changedAt: "2024-01-02T00:00:00.000Z", unrecorded: true });
  expect(Date.parse(before!.importedAt)).toBeGreaterThan(Date.UTC(2025, 0, 1));
  // A draft doesn't change when the published content changed.
  await ctx.cms.save("cat-mugs", { name: "Mugs and cups" });
  expect((await ctx.cms.imported("cat-mugs"))?.changedAt).toBe("2024-01-02T00:00:00.000Z");
  expect(await ctx.cms.versions("cat-mugs")).toEqual([]);
  // An entry made here isn't one the import made.
  const made = await ctx.cms.create("category", { name: "Jugs" });
  expect(await ctx.cms.imported(made)).toBeNull();
});

test("HIST-3: the first publish keeps what the import published as version 0, which can be seen and restored", async () => {
  await ctx.cms.publish("cat-mugs");
  const versions = await ctx.cms.versions("cat-mugs");
  expect(versions.map((version) => [version.version, version.kind])).toEqual([
    [0, "imported"],
    [1, "published"],
  ]);
  expect(versions[0]!.createdAt).toBe("2024-01-02T00:00:00.000Z");
  expect(versions[0]!.importedAt).toBeDefined();
  expect((await ctx.cms.version("cat-mugs", 0))?.name).toBe("Mugs");
  expect((await ctx.cms.imported("cat-mugs"))?.unrecorded).toBe(false);
  // Only once.
  await ctx.cms.save("cat-mugs", { name: "Mugs, cups and jugs" });
  await ctx.cms.publish("cat-mugs");
  expect((await ctx.cms.versions("cat-mugs")).map((version) => version.version)).toEqual([0, 1, 2]);
  await ctx.cms.restore("cat-mugs", 0);
  expect((await ctx.cms.get("cat-mugs"))?.data.name).toBe("Mugs");
});

test("HIST-3: Unpublish and a restore keep it too, and an entry nobody changes gets nothing", async () => {
  await ctx.cms.unpublish("cat-cups");
  expect((await ctx.cms.versions("cat-cups")).map((version) => [version.version, version.kind])).toEqual([[0, "imported"]]);

  await ctx.cms.save("cat-pots", { name: "Pots and pans" });
  await ctx.cms.discard("cat-pots");
  await ctx.cms.restore("cat-pots", 1);
  expect((await ctx.cms.versions("cat-pots")).map((version) => [version.version, version.kind])).toEqual([
    [0, "imported"],
    [1, "discarded"],
  ]);
  expect((await ctx.cms.version("cat-pots", 0))?.name).toBe("Pots");

  expect(await ctx.cms.versions("cat-bowls")).toEqual([]);
});
