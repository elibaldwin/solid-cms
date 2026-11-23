import { afterAll, beforeAll, expect, test } from "bun:test";
import { cacheTagHeaders, createTaggedCache } from "../server";
import { webhook, type InvalidationEvent } from "./invalidation";
import { block, setup } from "../test/fixture";

let ctx: Awaited<ReturnType<typeof setup>>;
beforeAll(async () => {
  ctx = await setup();
});
afterAll(() => ctx.raw.close());

test("CACHE-2: a page's dependency set becomes cache-tag headers, and nothing else", () => {
  expect(cacheTagHeaders(["page-1", "prod-2", "page-1", "asset-3"])).toEqual({
    "Cache-Tag": "asset-3,page-1,prod-2",
    "Surrogate-Key": "asset-3 page-1 prod-2",
  });
  expect(cacheTagHeaders(["a"], { prefix: "cms:" })["Cache-Tag"]).toBe("cms:a");
});

test("CACHE-2: a page built from more entries than a header can name is tagged all, so it still answers and any purge reaches it", () => {
  const many = Array.from({ length: 4000 }, (_, at) => `${String(at).padStart(32, "0")}`);
  expect(cacheTagHeaders(many)).toEqual({ "Cache-Tag": "all", "Surrogate-Key": "all" });
  expect(cacheTagHeaders(many, { prefix: "cms:" })["Cache-Tag"]).toBe("cms:all");
  expect(cacheTagHeaders(many.slice(0, 100))["Cache-Tag"].split(",")).toHaveLength(100);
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

test("CACHE-3: the webhook listener posts the event and never throws", async () => {
  const event: InvalidationEvent = { reason: "publish", entry: "a", tags: ["a", "b"] };
  const calls: { url: string; body: string }[] = [];
  const ok = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), body: String(init?.body) });
    return new Response(null, { status: 204 });
  }) as typeof fetch;
  await webhook("https://cdn.example/purge", ok)(event);
  // With "all": a page tagged with it read too many entries to name, and any change may touch it.
  expect(calls).toEqual([{ url: "https://cdn.example/purge", body: JSON.stringify({ ...event, tags: ["a", "b", "all"] }) }]);

  const errors: unknown[] = [];
  const original = console.error;
  console.error = (...args: unknown[]) => void errors.push(args[0]);
  try {
    await webhook("https://cdn.example/purge", (async () => new Response(null, { status: 500 })) as unknown as typeof fetch)(event);
    await webhook("https://cdn.example/purge", (async () => Promise.reject(new Error("offline"))) as unknown as typeof fetch)(event);
  } finally {
    console.error = original;
  }
  expect(errors).toEqual(["Invalidation webhook https://cdn.example/purge answered 500.", "Invalidation webhook https://cdn.example/purge failed."]);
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
