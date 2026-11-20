import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { planFind } from "../server";
import { category, config, product, setup } from "../test/fixture";

let ctx: Awaited<ReturnType<typeof setup>>;
beforeAll(async () => {
  ctx = await setup();
  const { cms } = ctx;
  const put = async (type: string, id: string, data: Record<string, unknown>, publish = true) => {
    await cms.create(type, data, { id });
    if (publish) await cms.publish(id);
  };
  await put("category", "mugs", { name: "Mugs", slug: "mugs", secret: "x" });
  await put("category", "hats", { name: "Hats", slug: "hats" });
  await put("product", "mug-s", { name: "Small mug", price: 8, category: "mugs" });
  await put("product", "mug-l", { name: "Large mug", price: 14, category: "mugs", related: ["mug-s"] });
  await put("product", "mug-x", { name: "Travel mug", price: 11, description: "Insulated", category: "mugs" });
  await put("product", "cap", { name: "Cap", price: 20, category: "hats", related: ["mug-l", "mug-s"] });
  await put("product", "beanie", { name: "Beanie", price: 16, category: "hats" }, false);
  await cms.save("mug-s", { name: "Small mug (new)", price: 9, category: "mugs" });
});
afterAll(() => ctx.raw.close());

describe("DATA-4: cms.find", () => {
  test("products in a category, sorted by price, is one SQL statement with inferred results", async () => {
    const { cms, log } = ctx;
    log.reset();
    const rows = await cms.find(product, {
      where: { "category.slug": "mugs" },
      orderBy: { price: "asc" },
      select: { name: true, price: true, category: { name: true } },
    });
    expect(log.count).toBe(1);
    expect(rows).toEqual([
      { id: "mug-s", type: "product", name: "Small mug", price: 8, category: { id: "mugs", type: "category", name: "Mugs" } },
      { id: "mug-x", type: "product", name: "Travel mug", price: 11, category: { id: "mugs", type: "category", name: "Mugs" } },
      { id: "mug-l", type: "product", name: "Large mug", price: 14, category: { id: "mugs", type: "category", name: "Mugs" } },
    ]);

    // The result type follows the select.
    const first = rows[0]!;
    const name: string = first.name;
    const categoryName: string | undefined = first.category?.name;
    // @ts-expect-error description was not selected
    const description = first.description;
    expect([name, categoryName, description]).toEqual(["Small mug", "Mugs", undefined]);

    const sql = planFind(config, "product", { where: { "category.slug": "mugs" }, select: { name: true } }).sql;
    expect(sql).not.toContain('"secret"');
    expect(sql).not.toContain('"description"');
  });

  test("filters, paging and counting", async () => {
    const { cms } = ctx;
    const names = async (options: Parameters<typeof cms.find<typeof product>>[1]) => (await cms.find(product, { select: { name: true }, ...options })).map((row) => row.name);

    expect(await names({ where: { price: { gte: 11, lt: 20 } }, orderBy: { price: "desc" } })).toEqual(["Large mug", "Travel mug"]);
    expect(await names({ where: { name: { contains: "MUG" }, description: null } })).toEqual(["Large mug", "Small mug"]);
    expect(await names({ where: { id: { in: ["cap", "mug-x"] } } })).toEqual(["Cap", "Travel mug"]);
    expect(await names({ where: { $or: [{ price: { lt: 9 } }, { "category.name": "Hats" }] }, orderBy: { name: "asc" } })).toEqual(["Cap", "Small mug"]);
    expect(await names({ where: { related: { has: "mug-s" } }, orderBy: { name: "asc" } })).toEqual(["Cap", "Large mug"]);
    expect(await names({ orderBy: { price: "asc" }, limit: 2, offset: 1 })).toEqual(["Travel mug", "Large mug"]);

    expect(await cms.count(product)).toBe(4);
    expect(await cms.count(product, { where: { "category.slug": "hats" } })).toBe(1);
    // With no select, every plain field comes back. Unset ones are absent, as their types say.
    expect(await cms.find(category, { orderBy: { name: "asc" } })).toEqual([
      { id: "hats", type: "category", name: "Hats", slug: "hats" },
      { id: "mugs", type: "category", name: "Mugs", slug: "mugs", secret: "x" },
    ]);
  });

  test("a draft query sees unpublished entries and draft changes; a published query sees neither", async () => {
    const { cms } = ctx;
    const drafts = await cms.find(product, { stage: "draft", where: { price: { lte: 16 } }, orderBy: { price: "asc" }, select: { name: true } });
    expect(drafts.map((row) => row.name)).toEqual(["Small mug (new)", "Travel mug", "Large mug", "Beanie"]);
    expect(await cms.count(product, { stage: "draft" })).toBe(5);
    expect((await cms.find(product, { where: { id: "mug-s" }, select: { name: true } }))[0]?.name).toBe("Small mug");
  });

  test("unknown fields and JSON columns are refused, not ignored", () => {
    expect(() => planFind(config, "product", { where: { nope: 1 } })).toThrow('find("product") filters on "nope", which "product" doesn\'t have.');
    expect(() => planFind(config, "product", { orderBy: { nope: "asc" } })).toThrow("to sort by");
    expect(() => planFind(config, "landingPage", { where: { blocks: 1 } })).toThrow("stored as JSON");
  });

  test("ONE-1: find speaks the query props' language: $and, paths through a list of references, has, hasAny, hasAll and $references", async () => {
    const { cms } = ctx;
    const names = async (where: Parameters<typeof cms.find<typeof product>>[1] extends infer O ? (O extends { where?: infer W } ? W : never) : never) => (await cms.find(product, { select: { name: true }, where, orderBy: { name: "asc" } })).map((row) => row.name);
    expect(await names({ $and: [{ price: { gte: 8 } }, { price: { lte: 11 } }] })).toEqual(["Small mug", "Travel mug"]);
    expect(await names({ "related.name": "Small mug" })).toEqual(["Cap", "Large mug"]);
    expect(await names({ related: { hasAny: ["mug-s", "nothing"] } })).toEqual(["Cap", "Large mug"]);
    expect(await names({ related: { hasAll: ["mug-l", "mug-s"] } })).toEqual(["Cap"]);
    expect(await names({ related: { hasAll: ["mug-s", "mug-x"] } })).toEqual([]);
    expect(await names({ $references: { type: "product", where: { name: "Small mug" } } })).toEqual(["Cap", "Large mug"]);
    expect(await names({ "category.id": { in: ["hats"] } })).toEqual(["Cap"]);
    // A value from a prop or the URL has a meaning only in a query prop.
    expect(() => planFind(config, "product", { where: { name: { prop: "title" } } })).toThrow("for query props");
    expect(() => planFind(config, "product", { where: { category: { slug: "mugs" } } as never })).toThrow('uses unknown operator "slug"');
  });
});
