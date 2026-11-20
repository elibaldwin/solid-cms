import type { Block, RichTextDoc } from "@cms/core";
import type { Cms } from "@cms/core/server";

export interface LargeSeedOptions {
  categories: number;
  products: number;
  authors: number;
  posts: number;
  /** Generated landing pages, each with a few dozen blocks. */
  pages: number;
  /** Blocks on the one very large page, "/large". */
  largePageBlocks: number;
  /** How many times the page of nested fragments places its row fragment. Thirty by default: 300 blocks once filled in. */
  fragmentRows?: number;
}

export const FULL_SCALE: LargeSeedOptions = { categories: 40, products: 2500, authors: 60, posts: 900, pages: 300, largePageBlocks: 500 };

const text = (...paragraphs: string[]): RichTextDoc => ({
  type: "doc",
  content: paragraphs.map((paragraph) => ({ type: "paragraph", content: [{ type: "text", text: paragraph }] })),
});

/**
 * Generates a large, deterministic dataset for measurement: thousands of entries, hundreds of pages,
 * and reference chains (each product is related to the next ones, so "related" can be followed a long way).
 * Returns how many entries it created.
 */
export async function seedLarge(cms: Cms, options: LargeSeedOptions = FULL_SCALE): Promise<number> {
  let created = 0;
  const put = async (type: string, id: string, data: Record<string, unknown>) => {
    await cms.create(type, data, { id });
    await cms.publish(id);
    created++;
  };
  const productId = (index: number) => `gen-prod-${index % options.products}`;
  let blockIds = 0;
  const block = (type: string, props: Block["props"] = {}, slots?: Block["slots"]): Block => ({ id: `g${(blockIds++).toString(36)}`, type, props, ...(slots ? { slots } : {}) });

  await put("asset", "gen-asset", { url: "/demo/mug.svg", mime: "image/svg+xml", width: 120, height: 90, alt: "Generated" });
  for (let index = 0; index < options.categories; index++) {
    await put("category", `gen-cat-${index}`, { name: `Category ${index}`, slug: `category-${index}` });
  }
  // Created last to first, so that every product a product is related to already exists and is published.
  for (let index = options.products - 1; index >= 0; index--) {
    const related = [1, 2, 3].map((step) => index + step).filter((next) => next < options.products).map(productId);
    await put("product", productId(index), {
      name: `Product ${index}`,
      slug: `product-${index}`,
      price: 5 + (index % 97) * 1.5,
      description: `Generated product number ${index}.`,
      image: "gen-asset",
      category: `gen-cat-${index % options.categories}`,
      related,
    });
  }
  for (let index = 0; index < options.authors; index++) await put("author", `gen-author-${index}`, { name: `Author ${index}`, bio: "Generated." });
  for (let index = 0; index < options.posts; index++) {
    await put("blogPost", `gen-post-${index}`, {
      title: `Post ${index}`,
      slug: `post-${index}`,
      body: text(`First paragraph of post ${index}.`, "Second paragraph."),
      author: `gen-author-${index % options.authors}`,
      tags: [`tag-${index % 12}`],
    });
  }

  const section = (seed: number): Block =>
    block("Section", { heading: `Section ${seed}` }, {
      children: [
        block("RichText", { body: text(`Paragraph ${seed}.`) }),
        block("Grid", {}, { cells: [0, 1, 2].map((offset) => block("ProductCard", { product: productId(seed * 3 + offset) })) }),
      ],
    });
  for (let index = 0; index < options.pages; index++) {
    await put("landingPage", `gen-page-${index}`, {
      title: `Generated page ${index}`,
      path: `/generated/${index}`,
      blocks: [
        block("Hero", { title: `Generated page ${index}`, subtitle: "From the large seed." }),
        ...Array.from({ length: 5 }, (_unused, at) => section(index * 5 + at)),
        block("ProductCarousel", { products: [0, 1, 2, 3].map((offset) => productId(index + offset)) }),
      ],
    });
  }

  // One page with roughly the requested number of blocks: a section is 6 blocks (itself, a text, a grid and three cards).
  const sections = Math.max(1, Math.round((options.largePageBlocks - 2) / 6));
  await put("landingPage", "gen-large", {
    title: "Large page",
    path: "/large",
    blocks: [
      block("Hero", { title: "Large page", subtitle: `${sections * 6 + 2} blocks.` }),
      ...Array.from({ length: sections }, (_unused, at) => section(at)),
      block("Accordion", { items: [{ title: "Why so big?", body: "To measure the editor." }] }),
    ],
  });
  // The same content twice, for comparing what fragments cost: once as fragments nested three deep (a row places
  // three cards, each of which places a badge), with parameters at each level, and once as the same blocks written out.
  const rows = options.fragmentRows ?? 30;
  const more = { type: "internal", ref: "gen-page-0" };
  await put("fragment", "gen-frag-badge", { name: "Generated badge", blocks: [{ id: "badge", type: "Button", props: { label: "See it", to: more } }], params: [{ block: "badge", prop: "label" }] });
  await put("fragment", "gen-frag-card", {
    name: "Generated card",
    blocks: [
      {
        id: "cardbox",
        type: "Section",
        props: { heading: "Card" },
        slots: { children: [{ id: "card", type: "ProductCard", props: { product: productId(0) } }, { id: "cardbadge", type: "Fragment", props: { fragment: "gen-frag-badge", overrides: { badge: { type: "Button", props: { label: "More" } } } } }] },
      },
    ],
    params: [{ block: "cardbox", prop: "heading" }, { block: "card", prop: "product" }],
  });
  await put("fragment", "gen-frag-row", {
    name: "Generated row",
    blocks: [
      {
        id: "rowbox",
        type: "Section",
        props: { heading: "Row" },
        slots: {
          children: [0, 1, 2].map((at) => ({
            id: `rowcard${at}`,
            type: "Fragment",
            props: { fragment: "gen-frag-card", overrides: { cardbox: { type: "Section", props: { heading: `Card ${at}` } }, card: { type: "ProductCard", props: { product: productId(at + 1) } } } },
          })),
        },
      },
    ],
    params: [{ block: "rowbox", prop: "heading" }],
  });
  await put("landingPage", "gen-fragments", {
    title: "Fragments, nested",
    path: "/fragments-nested",
    blocks: Array.from({ length: rows }, (_unused, row) => ({ id: `row${row}`, type: "Fragment", props: { fragment: "gen-frag-row", overrides: { rowbox: { type: "Section", props: { heading: `Row ${row}` } } } } })),
  });
  await put("landingPage", "gen-inlined", {
    title: "Fragments, written out",
    path: "/fragments-inlined",
    blocks: Array.from({ length: rows }, (_unused, row) =>
      block("Section", { heading: `Row ${row}` }, {
        children: [0, 1, 2].map((at) => block("Section", { heading: `Card ${at}` }, { children: [block("ProductCard", { product: productId(at + 1) }), block("Button", { label: "More", to: more })] })),
      }),
    ),
  });
  return created;
}
