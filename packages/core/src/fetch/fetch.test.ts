import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ConfigError } from "../schema/config";
import { defineConfig } from "../config/define";
import { f } from "../schema/fields";
import { type } from "../schema/types";
import { planPageFetch } from "./plan";
import { createPageFetcher } from "./page";
import { type GlobalSelect } from "../server";
import { type InvalidationEvent } from "../cache/invalidation";
import { DEPTH, block, comp, config, entriesOf, input, reaches, setup } from "../test/fixture";
import { PAGE_READ_STEPS } from "../db/instrument";

let ctx: Awaited<ReturnType<typeof setup>>;
beforeAll(async () => {
  ctx = await setup();
});
afterAll(() => ctx.raw.close());

/** Creates and publishes node1 -> ... -> node6, returning node1's id. */
async function chain(label: string): Promise<string> {
  let next: string | undefined;
  for (let level = DEPTH; level >= 1; level--) {
    const id: string = await ctx.cms.create(`node${level}`, { label: `${label}/${level}`, unused: "x", ...(next ? { next } : {}) });
    await ctx.cms.publish(id);
    next = id;
  }
  return next!;
}

describe("FETCH-2: the same round trips, whatever the page references", () => {
  const steps = new Set<number>();
  for (const count of [0, 10, 200]) {
    for (const depth of [1, 3, 6]) {
      test(`${count} references at depth ${depth}`, async () => {
        const { cms, log } = ctx;
        const heads: string[] = [];
        for (let index = 0; index < count; index++) heads.push(await chain(`c${count}d${depth}i${index}`));
        const path = `/chain-${count}-${depth}`;
        const id = await cms.create("landingPage", { title: "Chain", path, blocks: heads.map((link) => block(`Chain${depth}`, { link })) });
        await cms.publish(id);

        log.reset();
        const { page, deps } = await cms.fetchPage(path);
        steps.add(log.count);
        expect(log.count).toBe(PAGE_READ_STEPS);

        expect(page?.blocks).toHaveLength(count);
        for (const [index, item] of (page?.blocks ?? []).entries()) {
          let node = item.props.link as { label: string; next?: unknown; unused?: unknown } | undefined;
          for (let level = 1; level <= depth; level++) {
            expect(node?.label).toBe(`c${count}d${depth}i${index}/${level}`);
            expect(node).not.toHaveProperty("unused");
            node = node?.next as typeof node;
          }
          expect(node).toBeUndefined();
        }
        expect(deps).toHaveLength(1 + count * depth);
      }, 120_000);
    }
  }

  test("READ-1: every one of them took the same number, nothing growing with references or depth", () => {
    expect([...steps]).toEqual([PAGE_READ_STEPS]);
  });
});

describe("FETCH-3: only projected fields are selected", () => {
  test("the statement names projected columns and no others from referenced types", () => {
    const sql = planPageFetch(config, "published");
    expect(sql).toContain('"slug"');
    expect(sql).not.toContain('"secret"');
    expect(sql).not.toContain('"description"');
    expect(sql).not.toContain('"unused"');
    expect(sql).not.toMatch(/\.\*|to_jsonb/);
  });

  test("fields, nested references, lists, assets and links resolve to exactly their projections", async () => {
    const { cms, log } = ctx;
    const logo = await cms.create("asset", { url: "/logo.png", width: 10, height: 10, alt: "Logo", mime: "image/png" });
    const cat = await cms.create("category", { name: "Mugs", slug: "mugs", secret: "s3cret" });
    const mug = await cms.create("product", { name: "Mug", price: 12, description: "long", image: logo, category: cat });
    const cup = await cms.create("product", { name: "Cup", price: 8, category: cat, related: [mug] });
    const home = await cms.create("landingPage", { title: "Home", path: "/fetch-home", blocks: [] });
    const id = await cms.create("landingPage", {
      title: "Shop",
      path: "/fetch-shop",
      hero: logo,
      blocks: [
        block("Grid", {}, { cells: [block("ProductCard", { product: mug })] }),
        block("Carousel", { products: [cup, mug] }),
        block("Features", { items: [{ title: "One", product: cup }] }),
        block("Cta", { label: "Home", to: { type: "internal", ref: home } }),
        block("Cta", { label: "Docs", to: { type: "external", url: "https://example.com" } }),
      ],
    });
    for (const entry of [logo, cat, mug, cup, home, id]) await cms.publish(entry);

    log.reset();
    const { page, deps } = await cms.fetchPage("/fetch-shop");
    expect(log.count).toBe(PAGE_READ_STEPS);
    // An asset field's projection: what an <img> needs, and the type that says whether it can be resized.
    const image = { id: logo, type: "asset", url: "/logo.png", width: 10, height: 10, alt: "Logo", mime: "image/png" };
    expect(page?.fields).toEqual({ title: "Shop", hero: image });
    const [grid, carousel, features, internal, external] = page!.blocks;
    expect(grid?.slots?.cells?.[0]?.props).toEqual({
      product: { id: mug, type: "product", name: "Mug", price: 12, image, category: { id: cat, type: "category", name: "Mugs", slug: "mugs" } },
    });
    expect(carousel?.props.products).toEqual([
      { id: cup, type: "product", name: "Cup" },
      { id: mug, type: "product", name: "Mug" },
    ]);
    expect(features?.props.items).toEqual([{ title: "One", product: { id: cup, type: "product", name: "Cup" } }]);
    expect(internal?.props.to).toEqual({ type: "internal", ref: home, href: "/fetch-home" });
    expect(external?.props.to).toEqual({ type: "external", url: "https://example.com", href: "https://example.com" });
    expect(JSON.stringify(page)).not.toContain("s3cret");
    expect(entriesOf(deps)).toEqual([logo, cat, mug, cup, home, id].sort());
  });

  test("a draft read sees drafts and falls back to published; globals come in the same round trips", async () => {
    const { cms, log } = ctx;
    const cat = await cms.create("category", { name: "Old name" });
    const item = await cms.create("product", { name: "Item", category: cat });
    const id = await cms.create("landingPage", { title: "Stage", path: "/fetch-stage", blocks: [block("Grid", {}, { cells: [block("ProductCard", { product: item })] })] });
    for (const entry of [cat, item, id]) await cms.publish(entry);
    await cms.save(cat, { name: "New name" });
    await cms.save(id, { title: "Stage draft", path: "/fetch-stage", blocks: [] });

    const globals: Record<string, GlobalSelect> = { settings: { type: "siteSettings", select: { siteName: true } } };
    const settingsId = await cms.create("siteSettings", { siteName: "Fixture site" });
    await cms.publish(settingsId);

    log.reset();
    const live = await cms.fetchPage<{ settings: { siteName: string } }>("/fetch-stage", { globals });
    expect(log.count).toBe(PAGE_READ_STEPS);
    expect(live.page?.fields.title).toBe("Stage");
    expect(live.page?.blocks[0]?.slots?.cells?.[0]?.props.product).toMatchObject({ category: { name: "Old name" } });
    expect(live.globals.settings.siteName).toBe("Fixture site");
    expect(live.deps).toContain(settingsId);

    const draft = await cms.fetchPage("/fetch-stage", { stage: "draft" });
    expect(draft.page).toMatchObject({ stage: "draft", fields: { title: "Stage draft" }, blocks: [] });
    expect((await cms.fetchPage("/nope", { globals })).page).toBeNull();
  });
});

describe("MODEL-3: references to more than one target type", () => {
  test("each entry is projected by its own type, in the same round trips, and other types are refused", async () => {
    const { cms, log } = ctx;
    const cat = await cms.create("category", { name: "Poly cat", slug: "poly", secret: "hidden" });
    const item = await cms.create("product", { name: "Poly product", price: 7, description: "not selected" });
    const id = await cms.create("landingPage", {
      title: "Poly",
      path: "/fetch-poly",
      blocks: [block("Teaser", { item }), block("Teaser", { item: cat }), block("Mixed", { items: [cat, item, cat] })],
    });
    for (const entry of [cat, item, id]) await cms.publish(entry);

    log.reset();
    const { page, deps } = await cms.fetchPage("/fetch-poly");
    expect(log.count).toBe(PAGE_READ_STEPS);
    const category = { id: cat, type: "category", name: "Poly cat" };
    expect(page?.blocks.map((entry) => entry.props)).toEqual([
      { item: { id: item, type: "product", name: "Poly product", price: 7 } },
      { item: { ...category, slug: "poly" } },
      { items: [category, { id: item, type: "product", name: "Poly product" }, category] },
    ]);
    expect(entriesOf(deps)).toEqual([cat, item, id].sort());

    const settings = (await cms.find("siteSettings", { stage: "draft" }))[0]?.id ?? (await cms.create("siteSettings", { siteName: "S" }));
    await expect(cms.create("landingPage", { title: "Bad", path: "/fetch-poly-bad", blocks: [block("Teaser", { item: settings })] })).rejects.toThrow(
      "must reference a product or category, not a siteSettings",
    );
  });
});

describe("resolving unsaved content", () => {
  test("references in a draft that was never saved resolve in the same round tripss, by content path", async () => {
    const { cms, log } = ctx;
    const cat = await cms.create("category", { name: "Unsaved" });
    const item = await cms.create("product", { name: "Lamp", price: 30, category: cat });
    const draftOnly = await cms.create("product", { name: "Not yet" });
    await cms.publish(cat);
    await cms.publish(item);
    const data = { title: "Draft", path: "/unsaved", blocks: [{ id: "u1", type: "Carousel", props: { products: [item, draftOnly] } }] };

    log.reset();
    const resolved = await cms.resolveRefs("landingPage", data);
    expect(log.count).toBe(PAGE_READ_STEPS);
    // What it references is read as published (OWN-1): an entry never published isn't there.
    expect(resolved).toEqual({ "blocks/u1/products": [{ id: item, type: "product", name: "Lamp" }] });
    expect(await cms.resolveRefs("landingPage", { title: "Empty", path: "/e", blocks: [] })).toEqual({});
  });
});

describe("FETCH-4: cycles", () => {
  test("a cyclic projection is rejected when the config loads", () => {
    const a = type("a", { title: f.text(), b: f.ref("b", { select: { title: true, a: true } }) });
    const b = type("b", { title: f.text(), a: f.ref("a", { select: { title: true, b: true } }) });
    expect(() => defineConfig({ types: [a, b] })).toThrow(/cyclic projection: b\.a -> a\.b -> b\.a/);
  });

  test("a projection deeper than maxDepth, or naming an unknown field, is rejected", () => {
    expect(() => defineConfig({ ...input, maxDepth: 3 })).toThrow(/deeper than maxDepth/);
    const bad = comp("Bad", { item: f.ref("category", { select: { nope: true } }) });
    expect(() => defineConfig({ ...input, components: [bad] })).toThrow(ConfigError);
  });

  test("entries that reference each other resolve to the depth of the projection and no further", async () => {
    const { cms } = ctx;
    const one = await cms.create("product", { name: "One" });
    const two = await cms.create("product", { name: "Two", related: [one] });
    await cms.save(one, { name: "One", related: [two, one] });
    const id = await cms.create("landingPage", { title: "Cycle", path: "/fetch-cycle", blocks: [block("Carousel", { products: [one] })] });
    await cms.publish(one).catch(() => {});
    await cms.save(two, { name: "Two" });
    for (const entry of [two, one, id]) await cms.publish(entry);
    await cms.save(two, { name: "Two", related: [one] });
    await cms.publish(two);

    const { page } = await cms.fetchPage("/fetch-cycle");
    expect(page?.blocks[0]?.props.products).toEqual([{ id: one, type: "product", name: "One" }]);
  });
});

describe("CACHE-1 and CACHE-3: dependencies and invalidation", () => {
  test("DEPS-1: publishing a category purges the page that shows it through a product, not one that shows the product without it, and nothing unrelated", async () => {
    const { cms } = ctx;
    const cat = await cms.create("category", { name: "Shoes", secret: "a" });
    const shoe = await cms.create("product", { name: "Shoe", category: cat });
    const shown = await cms.create("landingPage", { title: "Shoes", path: "/cache-shoes", blocks: [block("Grid", {}, { cells: [block("ProductCard", { product: shoe })] })] });
    const named = await cms.create("landingPage", { title: "Names", path: "/cache-names", blocks: [block("Carousel", { products: [shoe] })] });
    const otherCat = await cms.create("category", { name: "Other" });
    const otherPage = await cms.create("landingPage", { title: "Other", path: "/cache-other", blocks: [] });
    for (const entry of [cat, shoe, shown, named, otherCat, otherPage]) await cms.publish(entry);
    const pages = await Promise.all(["/cache-shoes", "/cache-names", "/cache-other"].map((path) => cms.fetchPage(path)));
    expect(entriesOf(pages[0]!.deps)).toEqual([cat, shoe, shown].sort());
    expect(entriesOf(pages[1]!.deps)).toEqual([shoe, named].sort());

    const events: InvalidationEvent[] = [];
    const stop = cms.onInvalidate((event) => void events.push(event));
    await cms.save(cat, { name: "Footwear", secret: "a" });
    await cms.publish(cat);
    // A field no page reads.
    await cms.save(cat, { name: "Footwear", secret: "b" });
    await cms.publish(cat);
    stop();

    expect(events.map((event) => event.entry)).toEqual([cat, cat]);
    expect(pages.map(({ deps }) => reaches(deps, events[0]!.tags))).toEqual([true, false, false]);
    expect(pages.map(({ deps }) => reaches(deps, events[1]!.tags))).toEqual([false, false, false]);
  });
});

describe("READ-1: a page read names only what the page holds", () => {
  test("the second statement names no table of a type the page doesn't reach, and reads what the one statement for every page reads", async () => {
    const { cms, db, log } = ctx;
    const paths = ["/chain-0-1", "/chain-10-1", "/chain-10-6", "/cache-shoes", "/no-such-page"];
    const whole = createPageFetcher(config, db, {}, { whole: true });
    for (const path of paths) expect(await cms.fetchPage(path)).toEqual(await whole.fetchPage(path));
    const statement = async (path: string) => {
      log.reset();
      await cms.fetchPage(path);
      return log.statements.at(-1)!;
    };
    expect(await statement("/chain-0-1")).not.toContain('"cms_t_node1"');
    expect(await statement("/chain-10-1")).toContain('"cms_t_node1"');
    expect(await statement("/chain-10-1")).not.toContain('"cms_t_node2"');
    expect(await statement("/chain-10-6")).toContain('"cms_t_node6"');
  });

  test("the statements kept for what pages hold never pass their limit, and a page read again after its own went still reads the same", async () => {
    const { db } = ctx;
    const fetcher = createPageFetcher(config, db, {}, { statements: 2 });
    const paths = ["/chain-0-1", "/chain-10-1", "/chain-10-3", "/chain-10-6", "/cache-shoes"];
    const first = [];
    for (const path of paths) {
      first.push(await fetcher.fetchPage(path));
      expect(fetcher.kept).toBeLessThanOrEqual(2);
    }
    for (const [index, path] of paths.entries()) expect(await fetcher.fetchPage(path)).toEqual(first[index]!);
    expect(fetcher.kept).toBeLessThanOrEqual(2);
  });
});
