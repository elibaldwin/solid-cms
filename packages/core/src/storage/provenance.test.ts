import { afterAll, beforeAll, expect, test } from "bun:test";
import { setup } from "../test/fixture";
import type { ImportEntry } from "./store";

let a: Awaited<ReturnType<typeof setup>>;
beforeAll(async () => {
  a = await setup();
});
afterAll(async () => {
  await a.raw.close();
});

const day = (n: number) => Date.UTC(2024, 0, n);
const mugs = (name = "Mugs", updated = day(2)): ImportEntry => ({ id: "cat-mugs", type: "category", data: { name }, published: true, createdAt: day(1), updatedAt: updated });

test("SAFE-1: an entry edited in the CMS since its import is kept on a re-sync, and said", async () => {
  expect(await a.cms.importEntries([mugs()], { source: "test" })).toMatchObject({ loaded: 1, conflicts: [] });
  await a.cms.save("cat-mugs", { name: "Mugs, as an editor named them" });
  const resync = await a.cms.importEntries([mugs("Mugs from the source", day(3))], { source: "test" });
  expect(resync).toMatchObject({ loaded: 0, unchanged: 0, conflicts: [{ id: "cat-mugs", type: "category" }] });
  expect((await a.cms.get("cat-mugs"))?.data.name).toBe("Mugs, as an editor named them");
  // A publish is an edit too.
  await a.cms.publish("cat-mugs");
  expect((await a.cms.importEntries([mugs("Mugs from the source", day(3))], { source: "test" })).conflicts).toHaveLength(1);
});

test("SAFE-1: with overwriteEdits, the source's version replaces the edit, and a later re-sync leaves it alone", async () => {
  const overwritten = await a.cms.importEntries([mugs("Mugs from the source", day(3))], { source: "test", overwriteEdits: true });
  expect(overwritten).toMatchObject({ loaded: 1, conflicts: [] });
  expect((await a.cms.get("cat-mugs", "published"))?.data.name).toBe("Mugs from the source");
  expect(await a.cms.importEntries([mugs("Mugs from the source", day(3))], { source: "test" })).toMatchObject({ loaded: 0, unchanged: 1, conflicts: [] });
});

test("SAFE-1: the same source time with different transformed data is rewritten, and the entry's revision moves on", async () => {
  const before = (await a.cms.get("cat-mugs"))!.revision;
  const changed = await a.cms.importEntries([{ ...mugs("Mugs from the source", day(3)), data: { name: "Mugs from the source", slug: "mugs" } }], { source: "test" });
  expect(changed).toMatchObject({ loaded: 1, unchanged: 0, conflicts: [] });
  const after = await a.cms.get("cat-mugs", "published");
  expect(after?.data).toEqual({ name: "Mugs from the source", slug: "mugs" });
  expect(after?.revision).not.toBe(before);
});

test("SAFE-1: an entry made in the CMS with an id an import brings is never overwritten without overwriteEdits", async () => {
  await a.cms.create("category", { name: "Made here" }, { id: "cat-here" });
  const result = await a.cms.importEntries([{ id: "cat-here", type: "category", data: { name: "From the source" }, published: true }], { source: "test" });
  expect(result.conflicts.map((conflict) => conflict.id)).toEqual(["cat-here"]);
  expect((await a.cms.get("cat-here"))?.data.name).toBe("Made here");
  expect((await a.cms.importedEntries("test")).map((entry) => entry.id)).toEqual(["cat-mugs"]);
});

test("SAFE-2: a refused entry that other content already references stays with a warning, and the import finishes", async () => {
  const x = (data: Record<string, unknown>): ImportEntry => ({ id: "prod-x", type: "product", data: { name: "X", ...data }, published: false, updatedAt: day(10) });
  const y: ImportEntry = { id: "prod-y", type: "product", data: { name: "Y", related: ["prod-x"] }, published: false, updatedAt: day(10) };
  await a.cms.importEntries([x({}), y], { source: "test" });
  // X again, now pointing at an entry nobody has: it can't be removed, since Y points at it.
  const again = await Promise.race([
    a.cms.importEntries([{ ...x({ category: "cat-nowhere" }), updatedAt: day(11) }], { source: "test" }),
    Bun.sleep(10_000).then(() => "hung" as const),
  ]);
  expect(again).not.toBe("hung");
  expect(again).toMatchObject({ warnings: [{ id: "prod-x" }] });
  expect(await a.cms.get("prod-x")).not.toBeNull();
  expect((await a.raw.query("select 1 from cms_import_refs union all select 1 from cms_import_columns")).rows).toEqual([]);
  expect((await a.cms.whereUsed("prod-x")).map((usage) => usage.id)).toEqual(["prod-y"]);
});

test("SAFE-2: two imports at once don't corrupt each other's parked references", async () => {
  const fresh = await setup();
  try {
    const batch = (prefix: string): ImportEntry[] => [
      { id: `${prefix}-cat`, type: "category", data: { name: prefix }, published: true, updatedAt: day(1) },
      ...Array.from({ length: 20 }, (_unused, index): ImportEntry => ({ id: `${prefix}-p${index}`, type: "product", data: { name: `${prefix} ${index}`, category: `${prefix}-cat` }, published: true, updatedAt: day(1) })),
    ];
    const [one, two] = await Promise.all([fresh.cms.importEntries(batch("one"), { batchSize: 3, source: "test" }), fresh.cms.importEntries(batch("two"), { batchSize: 3, source: "test" })]);
    expect([one.skipped, two.skipped]).toEqual([[], []]);
    expect(one.loaded + two.loaded).toBe(42);
    expect((await fresh.cms.whereUsed("one-cat")).length).toBe(20);
    expect((await fresh.cms.whereUsed("two-cat")).length).toBe(20);
  } finally {
    await fresh.raw.close();
  }
});

test("SAFE-3: removals go entry by entry: one still referenced stays, and the rest go", async () => {
  await a.cms.importEntries(
    [
      { id: "gone-cat", type: "category", data: { name: "Gone" }, published: false, updatedAt: day(1) },
      { id: "gone-a", type: "product", data: { name: "A", category: "gone-cat" }, published: false, updatedAt: day(1) },
      { id: "gone-b", type: "product", data: { name: "B" }, published: false, updatedAt: day(1) },
    ],
    { source: "test" },
  );
  const keeper = await a.cms.create("product", { name: "Made here", related: ["gone-b"] });
  const first = await a.cms.removeEntries(["gone-cat", "gone-a", "gone-b"]);
  expect(first.removed.toSorted()).toEqual(["gone-a", "gone-cat"]);
  expect(first.refused.map((refusal) => refusal.id)).toEqual(["gone-b"]);
  expect((await a.cms.importedEntries("test")).map((entry) => entry.id)).toContain("gone-b");
  await a.cms.save(keeper, { name: "Made here" });
  expect(await a.cms.removeEntries(["gone-b"])).toEqual({ removed: ["gone-b"], refused: [] });
});
