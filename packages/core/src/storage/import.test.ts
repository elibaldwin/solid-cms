import { afterAll, beforeAll, expect, test } from "bun:test";
import type { InvalidationEvent } from "../cache/invalidation";
import { AccessDeniedError } from "../server";
import { block, entriesOf, setup } from "../test/fixture";
import type { ImportEntry } from "./store";

let a: Awaited<ReturnType<typeof setup>>;
let b: Awaited<ReturnType<typeof setup>>;
beforeAll(async () => {
  [a, b] = await Promise.all([setup(), setup()]);
});
afterAll(async () => {
  await Promise.all([a.raw.close(), b.raw.close()]);
});

const day = (n: number) => Date.UTC(2024, 0, n);
const input: ImportEntry[] = [
  { id: "cat-mugs", type: "category", data: { name: "Mugs", slug: "mugs" }, published: true, createdAt: day(1), updatedAt: day(2), publishedAt: day(1) },
  { id: "cat-pots", type: "category", data: { name: "Pots" }, published: false, createdAt: day(1), updatedAt: day(3) },
  { id: "prod-blue", type: "product", data: { name: "Blue mug", price: 12, category: "cat-mugs" }, published: true, createdAt: day(4), updatedAt: day(5), publishedAt: day(4) },
  { id: "prod-red", type: "product", data: { name: "Red mug", category: "cat-mugs", related: ["prod-blue"] }, published: true, createdAt: day(4), updatedAt: day(6) },
  { id: "prod-draft", type: "product", data: { name: "Draft pot", category: "cat-pots" }, published: false, updatedAt: day(7) },
  {
    id: "page-shop",
    type: "landingPage",
    data: { title: "Shop", path: "/shop", blocks: [block("Text", { body: "Hello" }), block("Features", { items: [{ title: "Blue", product: "prod-blue" }] }), block("Carousel", { products: ["prod-red", "prod-blue"] })] },
    published: true,
    createdAt: day(8),
    updatedAt: day(9),
  },
];
/** The same input each time: block ids included. */
const entries = () => JSON.parse(JSON.stringify(input)) as ImportEntry[];

/** Every content row the store writes, as data: entries, the type tables and references. Versions differ on purpose (OWN-5). */
async function rows(db: (typeof a)["raw"]) {
  const query = async (sql: string) => (await db.query<Record<string, unknown>>(sql)).rows;
  return {
    entries: await query("select id, type, published_at is not null as published from cms_entries order by id"),
    categories: await query("select * from cms_t_category order by entry_id, stage"),
    products: await query("select * from cms_t_product order by entry_id, stage"),
    pages: await query("select * from cms_t_landing_page order by entry_id, stage"),
    refs: await query("select source_id, stage, site, path, position, target_id from cms_refs order by source_id, stage, path, position"),
  };
}

test("LOAD-1: a bulk import and saves one by one write identical rows for the same input", async () => {
  const result = await a.cms.importEntries(entries(), { batchSize: 2 });
  expect(result).toMatchObject({ loaded: 6, unchanged: 0, skipped: [], warnings: [] });
  for (const entry of entries()) {
    await b.cms.create(entry.type, entry.data, { id: entry.id });
    if (entry.published) await b.cms.publish(entry.id);
  }
  expect(await rows(a.raw)).toEqual(await rows(b.raw));
  // And it reads as any other content.
  expect((await a.cms.fetchPage("/shop")).page?.blocks.map((each) => each.type)).toEqual(["Text", "Features", "Carousel"]);
});

test("LOAD-1 and OWN-5: the source's created, updated and first-published times are kept, and the import writes no versions", async () => {
  const { rows: times } = await a.raw.query<{ id: string; created: string; updated: string; published: string | null }>(
    "select id, (extract(epoch from created_at) * 1000)::bigint::text as created, (extract(epoch from updated_at) * 1000)::bigint::text as updated, (extract(epoch from published_at) * 1000)::bigint::text as published from cms_entries where id in ('cat-mugs', 'cat-pots', 'prod-red') order by id",
  );
  expect(times).toEqual([
    { id: "cat-mugs", created: String(day(1)), updated: String(day(2)), published: String(day(1)) },
    { id: "cat-pots", created: String(day(1)), updated: String(day(3)), published: null },
    // Published with no first-published time: when it was last updated.
    { id: "prod-red", created: String(day(4)), updated: String(day(6)), published: String(day(6)) },
  ]);
  expect((await a.raw.query("select entry_id from cms_versions")).rows).toEqual([]);
  // An entry's history starts at its first publish here.
  expect((await b.raw.query("select distinct entry_id from cms_versions")).rows).toHaveLength(4);
});

test("LOAD-1: an entry a save would refuse is skipped and said, never loaded half-valid", async () => {
  const result = await a.cms.importEntries([
    { id: "bad-required", type: "category", data: { slug: "no-name" }, published: true },
    { id: "bad-target", type: "product", data: { name: "Orphan", category: "cat-nowhere" }, published: true },
    { id: "bad-type", type: "product", data: { name: "Wrong", category: "prod-blue" } },
    { id: "bad-path", type: "landingPage", data: { title: "Also shop", path: "/shop", blocks: [] }, published: true },
    { id: "bad-kind", type: "nothing", data: {} },
    { id: "good", type: "category", data: { name: "Bowls" }, published: true },
  ]);
  expect(result.loaded).toBe(1);
  expect(result.skipped.map((each) => [each.id, each.issues.map((issue) => `${issue.path}: ${issue.message}`)])).toEqual([
    ["bad-required", ["name: is required"]],
    ["bad-path", ["path: is the address of another page"]],
    ["bad-kind", [': is of unknown type "nothing"']],
    ["bad-target", ['category: references missing entry "cat-nowhere"']],
    ["bad-type", ["category: must reference a category, not a product"]],
  ]);
  const { rows: left } = await a.raw.query<{ id: string }>("select id from cms_entries where id like 'bad-%' union all select entry_id from cms_t_product where entry_id like 'bad-%' union all select source_id from cms_refs where source_id like 'bad-%'");
  expect(left).toEqual([]);
});

test("LOAD-2: a second run changes only what changed, removes what is gone, and tells the cache", async () => {
  const events: InvalidationEvent[] = [];
  const stop = a.cms.onInvalidate((event) => void events.push(event));
  try {
    const again = entries();
    const changed = again.find((entry) => entry.id === "prod-blue")!;
    changed.data = { ...changed.data, price: 14 };
    changed.updatedAt = day(20);
    const result = await a.cms.importEntries(again);
    expect(result).toMatchObject({ loaded: 1, unchanged: 5, skipped: [] });
    expect((await a.cms.get("prod-blue", "published"))?.data.price).toBe(14);
    expect(await a.cms.versions("prod-blue")).toEqual([]);
    expect(events).toEqual([{ reason: "import", entry: "", tags: expect.arrayContaining(["prod-blue"]) }]);
    expect(entriesOf(events[0]!.tags)).toEqual(["prod-blue"]);
    // Something still referenced can't go; once nothing does, it can.
    expect((await a.cms.removeEntries(["cat-pots"])).refused).toEqual([{ id: "cat-pots", message: expect.stringContaining('Cannot delete "cat-pots"') }]);
    expect((await a.cms.removeEntries(["prod-draft", "cat-pots", "good"])).removed.toSorted()).toEqual(["cat-pots", "good", "prod-draft"]);
    expect(await a.cms.get("cat-pots")).toBeNull();
  } finally {
    stop();
  }
});

test("LOAD-2: an interrupted import leaves its references parked, and the next run indexes them", async () => {
  const fresh = await setup();
  try {
    async function* broken() {
      yield* entries().slice(0, 4);
      throw new Error("The connection dropped.");
    }
    expect(fresh.cms.importEntries(broken(), { batchSize: 2 })).rejects.toThrow("The connection dropped.");
    await Bun.sleep(50);
    const parked = await fresh.raw.query<{ count: string }>("select count(*)::text as count from cms_import_refs");
    expect(Number(parked.rows[0]!.count)).toBeGreaterThan(0);
    const result = await fresh.cms.importEntries(entries(), { batchSize: 2 });
    expect(result).toMatchObject({ loaded: 2, unchanged: 4, skipped: [] });
    expect((await fresh.cms.whereUsed("cat-mugs")).map((usage) => usage.id)).toEqual(["prod-blue", "prod-red"]);
    expect((await fresh.raw.query("select 1 from cms_import_refs")).rows).toEqual([]);
  } finally {
    await fresh.raw.close();
  }
});

test("LOAD-1: an import is the system's, never a user's", async () => {
  expect(a.cms.as({ id: "editor" }).importEntries([])).rejects.toBeInstanceOf(AccessDeniedError);
});

test("SCALE-3: a list reads only the fields asked for, which is how 37k pages list without their block trees", async () => {
  const listed = await a.cms.list("landingPage", ["title", "path"]);
  expect(listed.map((entry) => entry.data)).toEqual([{ title: "Shop", path: "/shop" }]);
  expect((await a.cms.list("landingPage"))[0]!.data.blocks).toHaveLength(3);
});

test("DRAFT-2: an entry given unpublished changes is loaded published with them as its draft, which publishes as any draft", async () => {
  const fresh = await setup();
  try {
    const changes = (name: string | undefined, at: number) => ({ data: name === undefined ? { slug: "pans" } : { name, slug: "pans" }, updatedAt: at });
    const pans: ImportEntry = { id: "cat-pans", type: "category", data: { name: "Pans", slug: "pans" }, published: true, createdAt: day(1), updatedAt: day(2), publishedAt: day(1), draft: changes("Pans and pots", day(5)) };
    const same: ImportEntry = { id: "cat-cups", type: "category", data: { name: "Cups" }, published: true, updatedAt: day(2), draft: { data: { name: "Cups" }, updatedAt: day(5) } };
    const refused: ImportEntry = { id: "cat-jugs", type: "category", data: { name: "Jugs" }, published: true, updatedAt: day(2), draft: { data: {}, updatedAt: day(5) } };
    const result = await fresh.cms.importEntries([pans, same, refused]);
    expect(result).toMatchObject({ loaded: 3, skipped: [], draftsRefused: [{ id: "cat-jugs", type: "category", issues: [{ path: "name", message: "is required" }] }] });
    expect((await fresh.cms.get("cat-pans", "published"))?.data.name).toBe("Pans");
    expect((await fresh.cms.get("cat-pans", "draft"))?.data.name).toBe("Pans and pots");
    expect(await fresh.cms.hasDraft("cat-pans")).toBe(true);
    // A draft that changes nothing isn't one; a refused one leaves the published content loaded.
    expect(await fresh.cms.hasDraft("cat-cups")).toBe(false);
    expect(await fresh.cms.hasDraft("cat-jugs")).toBe(false);
    expect((await fresh.cms.get("cat-jugs", "published"))?.data.name).toBe("Jugs");
    // The entry last changed when the draft was made, over the published content of its own time.
    const { rows } = await fresh.raw.query<{ updated: string; base: string }>("select (extract(epoch from updated_at) * 1000)::bigint::text as updated, (extract(epoch from draft_base) * 1000)::bigint::text as base from cms_entries where id = 'cat-pans'");
    expect(rows[0]).toEqual({ updated: String(day(5)), base: String(day(2)) });
    expect(await fresh.cms.importEntries([pans, same, refused])).toMatchObject({ loaded: 0, unchanged: 3 });
    expect(await fresh.cms.importEntries([{ ...pans, draft: changes("Pans and lids", day(6)) }])).toMatchObject({ loaded: 1 });
    expect((await fresh.cms.get("cat-pans", "draft"))?.data.name).toBe("Pans and lids");
    await fresh.cms.publish("cat-pans");
    expect((await fresh.cms.get("cat-pans", "published"))?.data.name).toBe("Pans and lids");
    expect(await fresh.cms.hasDraft("cat-pans")).toBe(false);
  } finally {
    await fresh.raw.close();
  }
});
