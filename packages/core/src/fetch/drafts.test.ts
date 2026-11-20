import { afterAll, beforeAll, expect, test } from "bun:test";
import { block, setup } from "../test/fixture";

// OWN-1: a draft read (the editor's preview, or a draft link) shows the draft of the entry being read, and nothing
// else's. Everything it references or lists is read as published; what was never published isn't there.
let ctx: Awaited<ReturnType<typeof setup>>;
beforeAll(async () => {
  ctx = await setup();
});
afterAll(() => ctx.raw.close());

test("OWN-1: in a page's draft read, a draft-only entry isn't there, an edited entry shows as published, and the page itself as its draft", async () => {
  const { cms } = ctx;
  const edited = await cms.create("product", { name: "Lamp" });
  await cms.publish(edited);
  await cms.save(edited, { name: "Lamp, renamed in a draft" });
  const fresh = await cms.create("product", { name: "Not published yet" });
  const shop = await cms.create("landingPage", { title: "Shop", path: "/own1", blocks: [block("Carousel", { products: [edited] })] });
  await cms.publish(shop).catch(() => undefined);
  await cms.save(shop, { title: "Shop, as drafted", path: "/own1", blocks: [block("Carousel", { products: [edited, fresh] })] });

  // A draft link and the editor's preview read the same way: the page's draft, everything else published.
  const draft = await cms.fetchPage("/own1", { stage: "draft" });
  expect(draft.page?.fields.title).toBe("Shop, as drafted");
  expect(draft.page?.blocks[0]?.props.products).toEqual([expect.objectContaining({ id: edited, name: "Lamp" })]);

  // The editor resolves the content it is editing the same way.
  const resolved = await cms.resolveRefs("landingPage", { title: "Unsaved", path: "/own1", blocks: [{ id: "x", type: "Carousel", props: { products: [edited, fresh] } }] });
  expect(resolved["blocks/x/products"]).toEqual([expect.objectContaining({ id: edited, name: "Lamp" })]);

  // Published, the new product shows.
  await cms.publish(fresh);
  const later = await cms.fetchPage("/own1", { stage: "draft" });
  expect((later.page!.blocks[0]!.props.products as { name: string }[]).map((product) => product.name)).toEqual(["Lamp", "Not published yet"]);
});
