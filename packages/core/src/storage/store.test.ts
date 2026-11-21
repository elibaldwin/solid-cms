import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ValidationError } from "../content/validate";
import { ConflictError, PublishBlockedError, ReferencedError } from "../server";
import { block, setup } from "../test/fixture";

let ctx: Awaited<ReturnType<typeof setup>>;
beforeAll(async () => {
  ctx = await setup();
});
afterAll(() => ctx.raw.close());

test("UI-2: preferences are kept per user, by key", async () => {
  const { preferences } = ctx.cms;
  expect(await preferences.get("ada")).toEqual({});
  await preferences.set("ada", "theme", "dark");
  await preferences.set("ada", "viewports", [{ name: "Small phone", width: 360 }]);
  await preferences.set("grace", "theme", "system");
  await preferences.set("ada", "theme", "light");
  expect(await preferences.get("ada")).toEqual({ theme: "light", viewports: [{ name: "Small phone", width: 360 }] });
  expect(await preferences.get("grace")).toEqual({ theme: "system" });
  await preferences.set("ada", "viewports", undefined);
  expect(await preferences.get("ada")).toEqual({ theme: "light" });
});

test("PG-8: a save that names the revision it started from is refused once someone else has saved", async () => {
  const { cms } = ctx;
  const id = await cms.create("category", { name: "Lamps", slug: "lamps-pg8" });
  const opened = (await cms.get(id))!.revision;
  // Two editors open the same draft. The first saves; the second, still on the old revision, is refused.
  const first = await cms.save(id, { name: "Lamps and lights", slug: "lamps-pg8" }, { revision: opened });
  expect(first).not.toBe(opened);
  const refused = cms.save(id, { name: "Lighting", slug: "lamps-pg8" }, { revision: opened });
  await expect(refused).rejects.toBeInstanceOf(ConflictError);
  expect((await cms.get(id))!.data.name).toBe("Lamps and lights");
  // After reloading, the second editor's save goes through, and so does one that names no revision.
  const reloaded = (await cms.get(id))!.revision;
  expect(reloaded).toBe(first);
  const second = await cms.save(id, { name: "Lighting", slug: "lamps-pg8" }, { revision: reloaded });
  expect((await cms.get(id))!.data.name).toBe("Lighting");
  // Publishing is a change too: a draft opened before it can't be saved over it.
  await cms.publish(id);
  await expect(cms.save(id, { name: "Lights", slug: "lamps-pg8" }, { revision: second })).rejects.toBeInstanceOf(ConflictError);
  await cms.save(id, { name: "Lights", slug: "lamps-pg8" });
  expect((await cms.get(id))!.data.name).toBe("Lights");
});

describe("DATA-1: typed relational storage", () => {
  test("scalar fields are typed columns, not JSON", async () => {
    const { rows } = await ctx.db.query<{ column_name: string; data_type: string }>(
      "select column_name, data_type from information_schema.columns where table_name = 'cms_t_product' order by column_name",
    );
    expect(Object.fromEntries(rows.map((row) => [row.column_name, row.data_type]))).toEqual({
      category: "text",
      // Every row's words, generated and indexed for full-text search (PG-7).
      cms_search: "tsvector",
      description: "text",
      entry_id: "text",
      image: "text",
      name: "text",
      price: "double precision",
      related: "jsonb",
      stage: "text",
    });
  });

  test("values round-trip through their column types", async () => {
    const { cms } = ctx;
    const id = await cms.create("landingPage", { title: "T", path: "/types", publishedOn: "2026-11-19", accent: { token: "color.brand" }, blocks: [] });
    expect((await cms.get(id))?.data).toEqual({ title: "T", path: "/types", publishedOn: "2026-11-19", accent: { token: "color.brand" }, blocks: [] });
  });
});

describe("MODEL-4: validation on save and publish", () => {
  test("invalid data is rejected with the path of each problem", async () => {
    const { cms } = ctx;
    const attempt = cms.create("product", { price: "cheap", colour: "red" });
    await expect(attempt).rejects.toBeInstanceOf(ValidationError);
    const issues = await attempt.catch((error: ValidationError) => error.issues);
    expect(issues).toEqual([
      { path: "name", message: "is required" },
      { path: "price", message: "must be a number" },
      { path: "colour", message: "is not a declared field" },
    ]);
  });

  test("block trees are validated: props, allowed components and slot limits", async () => {
    const { cms } = ctx;
    const card = block("ProductCard", { product: "missing" });
    const attempt = cms.create("landingPage", {
      title: "Bad",
      path: "/bad",
      blocks: [block("Text", { size: "xl" }), card, block("Grid", {}, { cells: [] }), block("Nope")],
    });
    const issues = await attempt.catch((error: ValidationError) => error.issues.map((issue) => issue.message));
    expect(issues).toEqual([
      "is required",
      "is not one of the allowed options",
      'component "ProductCard" is not allowed here',
      "needs at least 1",
      'uses unknown component "Nope"',
      'references missing entry "missing"',
    ]);
  });

  test("a reference must point at the declared target type", async () => {
    const { cms } = ctx;
    const cat = await cms.create("category", { name: "Mugs" });
    const other = await cms.create("category", { name: "Other" });
    await expect(cms.create("product", { name: "Mug", category: cat, related: [other] })).rejects.toThrow("must reference a product, not a category");
  });
});

describe("DATA-2 and DATA-3: references are foreign keys, and usage is queryable", () => {
  test("a referenced entry cannot be deleted, by the API or by raw SQL", async () => {
    const { cms, db } = ctx;
    const cat = await cms.create("category", { name: "Hats" });
    const hat = await cms.create("product", { name: "Hat", category: cat });
    const pageId = await cms.create("landingPage", {
      title: "Hats",
      path: "/hats",
      blocks: [block("Section", {}, { children: [block("Features", { items: [{ title: "Warm", product: hat }] })] })],
    });

    const blocked = await cms.delete(hat).catch((error: unknown) => error);
    expect(blocked).toBeInstanceOf(ReferencedError);
    expect((blocked as ReferencedError).usages).toEqual([
      { id: pageId, type: "landingPage", stage: "draft", path: expect.stringMatching(/^blocks\/b\d+\/items\.0\.product$/) },
    ]);
    expect((blocked as Error).message).toContain(`landingPage "${pageId}"`);

    await expect(db.query("delete from cms_entries where id = $1", [hat])).rejects.toThrow(/foreign key/);
    await expect(db.query("delete from cms_entries where id = $1", [cat])).rejects.toThrow(/foreign key/);

    expect(await cms.whereUsed(cat)).toEqual([{ id: hat, type: "product", stage: "draft", path: "category" }]);
    await cms.delete(pageId);
    await cms.delete(hat);
    await cms.delete(cat);
    expect(await cms.get(cat)).toBeNull();
  });

  test("where-used is served by an index on the target", async () => {
    const { rows } = await ctx.db.query<{ indexdef: string }>("select indexdef from pg_indexes where indexname = 'cms_refs_target_idx'");
    expect(rows[0]?.indexdef).toContain("(target_id)");
  });
});

describe("DATA-5: draft and published states", () => {
  test("published reads never see draft data, and draft reads fall back to published", async () => {
    const { cms } = ctx;
    const id = await cms.create("category", { name: "v1" });
    expect(await cms.get(id, "published")).toBeNull();
    expect((await cms.get(id, "draft"))?.stage).toBe("draft");

    expect(await cms.publish(id)).toBe(true);
    expect(await cms.get(id, "draft")).toMatchObject({ stage: "published", published: true, data: { name: "v1" } });

    await cms.save(id, { name: "v2" });
    expect((await cms.get(id, "published"))?.data).toEqual({ name: "v1" });
    expect((await cms.get(id, "draft"))?.data).toEqual({ name: "v2" });

    await cms.publish(id);
    expect((await cms.get(id, "published"))?.data).toEqual({ name: "v2" });
    expect(await cms.publish(id)).toBe(false);

    await cms.unpublish(id);
    expect(await cms.get(id, "published")).toBeNull();
    expect((await cms.get(id, "draft"))?.data).toEqual({ name: "v2" });
  });

  test("discarding a draft returns to the published content, and never deletes an unpublished entry", async () => {
    const { cms } = ctx;
    const id = await cms.create("category", { name: "kept" });
    expect(await cms.discard(id)).toBeNull();
    expect((await cms.get(id))?.data).toEqual({ name: "kept" });
    await cms.publish(id);
    await cms.save(id, { name: "changed" });
    expect(await cms.discard(id)).toMatchObject({ version: 2, schedules: [] });
    expect(await cms.get(id)).toMatchObject({ stage: "published", data: { name: "kept" } });
    expect(await cms.discard(id)).toBeNull();
  });

  test("a singleton type holds one entry", async () => {
    const { cms } = ctx;
    await cms.create("siteSettings", { siteName: "Site" });
    await expect(cms.create("siteSettings", { siteName: "Again" })).rejects.toThrow("already exists");
  });
});

describe("FETCH-5: published content never points at unpublished entries", () => {
  test("publishing lists the unpublished references, and unpublishing a used entry is refused", async () => {
    const { cms } = ctx;
    const cat = await cms.create("category", { name: "Bags" });
    const bag = await cms.create("product", { name: "Bag", category: cat });

    const blocked = await cms.publish(bag).catch((error: unknown) => error);
    expect(blocked).toBeInstanceOf(PublishBlockedError);
    expect((blocked as PublishBlockedError).unpublished).toEqual([{ path: "category", target: cat }]);

    await cms.publish(cat);
    await cms.publish(bag);
    await expect(cms.unpublish(cat)).rejects.toBeInstanceOf(ReferencedError);
  });
});
