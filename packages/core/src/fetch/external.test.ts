import { afterAll, beforeAll, expect, test } from "bun:test";
import { createCms } from "../server";
import { defineConfig } from "../config/define";
import { page } from "../schema/config";
import { f } from "../schema/fields";
import { fragmentType, type } from "../schema/types";
import { comp, setup } from "../test/fixture";
import type { ExternalSource } from "./external";
import { PAGE_READ_STEPS } from "../db/instrument";

// DEMO-STORE-3: ids in another system, resolved with one call per source for everything a page holds.
interface Offer {
  sku: string;
  price: number;
}
const product = type("product", { name: f.text({ required: true }), offer: f.external<Offer>("commerce") });
const components = [
  comp("Card", { product: f.ref(product, { select: { name: true, offer: true } }) }),
  comp("Pick", { offer: f.external<Offer>("commerce"), note: f.text() }),
  comp("Shelf", { items: f.query(product, { select: { name: true, offer: true }, orderBy: { name: "asc" }, limit: 10 }) }),
];
const landing = page("landing", { route: "/*path", fields: { title: f.text({ required: true }), featured: f.external<Offer>("commerce") }, allow: ["Card", "Pick", "Shelf", "Fragment"] });
const config = defineConfig({ types: [fragmentType(), product], pages: [landing], components });

const calls: string[][] = [];
const commerce: ExternalSource = {
  async resolve(ids) {
    calls.push([...ids]);
    return Object.fromEntries(ids.filter((id) => id !== "gone").map((id) => [id, { sku: id, price: id.length * 10 }]));
  },
};

let ctx: Awaited<ReturnType<typeof setup>>;
let cms: ReturnType<typeof createCms>;
beforeAll(async () => {
  ctx = await setup(config);
  cms = createCms({ config, db: ctx.db, sources: { commerce } });
  const put = async (kind: string, data: Record<string, unknown>, id?: string) => {
    const made = await cms.create(kind, data, id ? { id } : {});
    await cms.publish(made);
    return made;
  };
  const mug = await put("product", { name: "Mug", offer: "sku-mug" });
  await put("product", { name: "Tote", offer: "sku-tote" });
  await put("fragment", { name: "Promo", blocks: [{ id: "p", type: "Pick", props: { offer: "sku-cap" } }], params: [{ block: "p", prop: "offer" }] }, "promo");
  await put("landing", {
    title: "Shop",
    path: "/shop",
    featured: "sku-mug",
    blocks: [
      { id: "c", type: "Card", props: { product: mug } },
      { id: "k", type: "Pick", props: { offer: "gone", note: "no longer sold" } },
      { id: "s", type: "Shelf", props: {} },
      { id: "f1", type: "Fragment", props: { fragment: "promo" } },
      { id: "f2", type: "Fragment", props: { fragment: "promo", overrides: { p: { type: "Pick", props: { offer: "sku-hat" } } } } },
    ],
  });
});
afterAll(() => ctx.raw.close());

test("DEMO-STORE-3: a page's external ids, wherever they are, are resolved with one call to their source beside the page's round trips", async () => {
  ctx.log.reset();
  calls.length = 0;
  const { page, deps } = await cms.fetchPage("/shop");
  expect(ctx.log.count).toBe(PAGE_READ_STEPS);
  // In a page field, a referenced entry, a block's prop, a query's items, and a fragment placed twice with its own value.
  expect(calls).toEqual([["gone", "sku-cap", "sku-hat", "sku-mug", "sku-tote"]]);
  expect(page!.fields.featured).toEqual({ sku: "sku-mug", price: 70 });
  const [card, pick, shelf, first, second] = page!.blocks;
  expect(card!.props.product).toMatchObject({ name: "Mug", offer: { sku: "sku-mug", price: 70 } });
  expect(pick!.props).toEqual({ offer: null, note: "no longer sold" });
  expect((shelf!.props.items as { items: unknown[] }).items).toEqual([expect.objectContaining({ name: "Mug", offer: { sku: "sku-mug", price: 70 } }), expect.objectContaining({ name: "Tote", offer: { sku: "sku-tote", price: 80 } })]);
  expect(first!.slots!.content![0]!.props.offer).toEqual({ sku: "sku-cap", price: 70 });
  expect(second!.slots!.content![0]!.props.offer).toEqual({ sku: "sku-hat", price: 70 });
  // A host that hears a price changed can drop exactly the pages that show it.
  expect(deps).toEqual(expect.arrayContaining(["external:commerce:sku-mug", "external:commerce:sku-hat"]));
});

test("the editor's read of unsaved content gets external values by path, with one call", async () => {
  calls.length = 0;
  const { resolved, fragments } = await cms.resolveContent("landing", { title: "Shop", path: "/shop", featured: "sku-new", blocks: [{ id: "k", type: "Pick", props: { offer: "sku-tote" } }, { id: "f", type: "Fragment", props: { fragment: "promo" } }] });
  expect(calls).toEqual([["sku-cap", "sku-new", "sku-tote"]]);
  expect(resolved.featured).toEqual([{ sku: "sku-new", price: 70 }]);
  expect(resolved["blocks/k/offer"]).toEqual([{ sku: "sku-tote", price: 80 }]);
  expect(fragments.promo!.resolved["blocks/p/offer"]).toEqual([{ sku: "sku-cap", price: 70 }]);
});

test("an external field stores the id and validates it as one", async () => {
  await expect(cms.create("product", { name: "Bad", offer: 5 })).rejects.toThrow(/offer: must be an id/);
  const stored = (await cms.get((await cms.find("product", { where: { name: "Mug" } }))[0]!.id))!.data;
  expect(stored.offer).toBe("sku-mug");
});
