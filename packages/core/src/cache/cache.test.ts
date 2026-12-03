import { afterAll, beforeAll, expect, test } from "bun:test";
import { tagHeaders, tagOf, TAG_LENGTH } from "./purge";
import { createTaggedCache } from "./tags";
import { block, setup } from "../test/fixture";

let ctx: Awaited<ReturnType<typeof setup>>;
beforeAll(async () => {
  ctx = await setup();
});
afterAll(() => ctx.raw.close());

test("CACHE-2 and PURGE-1: a page's dependency set becomes cache-tag headers of short tags of one length, both headers when no target is set", () => {
  const tags = ["asset-3", "page-1", "prod-2"].map(tagOf).sort();
  expect(tagHeaders(["page-1", "prod-2", "page-1", "asset-3"], [])).toEqual({ "Cache-Tag": tags.join(","), "Surrogate-Key": tags.join(" ") });
  for (const name of ["a", "page-1", "l:2b1q:shoes", `a:/${"long/".repeat(200)}`]) expect(tagOf(name)).toMatch(new RegExp(`^[0-9a-z]{${TAG_LENGTH}}$`));
  expect(new Set(Array.from({ length: 50_000 }, (_, at) => tagOf(`prod-${at}`))).size).toBe(50_000);
});

test("CACHE-2 and PURGE-1: a page over its target's budget is tagged all, so it still answers and any purge reaches it", () => {
  const many = Array.from({ length: 4000 }, (_, at) => `entry-${at}`);
  expect(tagHeaders(many, [])).toEqual({ "Cache-Tag": "all", "Surrogate-Key": "all" });
  expect(tagHeaders(many.slice(0, 100), [])["Cache-Tag"]!.split(",")).toHaveLength(100);
  // CloudFront's budget, on paper: 50 tags a page.
  const cloudFront = { headers: [{ name: "Cache-Tag", separator: "," }], budget: { bytes: 16_000, tags: 50, tagLength: 256 } };
  expect(tagHeaders(many.slice(0, 50), [cloudFront])["Cache-Tag"]!.split(",")).toHaveLength(50);
  expect(tagHeaders(many.slice(0, 51), [cloudFront])).toEqual({ "Cache-Tag": "all" });
});

test("CACHE-2 and CACHE-3: a cache tagged with dependency sets is purged by exactly the invalidation events that touch it", async () => {
  const { cms } = ctx;
  const cat = await cms.create("category", { name: "Lamps" });
  const lamp = await cms.create("product", { name: "Lamp", category: cat });
  const shop = await cms.create("landingPage", { title: "Shop", path: "/cache/shop", blocks: [block("Grid", {}, { cells: [block("ProductCard", { product: lamp })] })] });
  const about = await cms.create("landingPage", { title: "About", path: "/cache/about", blocks: [] });
  for (const id of [cat, lamp, shop, about]) await cms.publish(id);

  const cache = createTaggedCache<string>();
  const stop = cms.onInvalidate((event) => void cache.invalidate(event.tags));
  const render = async (path: string) => {
    const hit = cache.get(path);
    if (hit) return `hit:${hit}`;
    const result = await cms.fetchPage(path);
    const html = JSON.stringify(result.page?.blocks);
    cache.set(path, html, result.deps);
    return `miss:${html}`;
  };

  expect(await render("/cache/shop")).toStartWith("miss:");
  expect(await render("/cache/about")).toStartWith("miss:");
  expect(await render("/cache/shop")).toStartWith("hit:");

  // The category is two references away from the shop page, and not on the about page at all.
  await cms.save(cat, { name: "Lighting" });
  await cms.publish(cat);
  const fresh = await render("/cache/shop");
  expect(fresh).toStartWith("miss:");
  expect(fresh).toContain("Lighting");
  expect(await render("/cache/about")).toStartWith("hit:");
  expect(cache.size).toBe(2);
  stop();
});

test("ACCESS-3: a cache with a byte cap stays under it, whatever keys come in, and drops what was used least recently", () => {
  const cache = createTaggedCache<string>({ maxBytes: 10_000, sizeOf: (html) => html.length });
  const page = "x".repeat(900);
  cache.set("/search", page, ["home"]);
  for (let index = 0; index < 5_000; index++) {
    cache.set(`/search?q=${index}`, page, ["search"]);
    // The page itself is read all the while, so it stays.
    expect(cache.get("/search")).toBe(page);
    expect(cache.bytes).toBeLessThanOrEqual(10_000);
  }
  expect(cache.size).toBe(11);
  expect(cache.get("/search?q=0")).toBeUndefined();
  expect(cache.get("/search?q=4999")).toBe(page);
  // Purging still finds what is left, and the count of bytes follows.
  expect(cache.invalidate(["search"])).toBe(10);
  expect(cache.bytes).toBe(900);
  // A value larger than the cap isn't kept.
  cache.set("/huge", "x".repeat(20_000), []);
  expect(cache.get("/huge")).toBeUndefined();
});
