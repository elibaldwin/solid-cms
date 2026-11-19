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
  return created;
}
