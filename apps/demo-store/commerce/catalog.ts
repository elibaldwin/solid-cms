import { products } from "../src/seed/products";

/**
 * The mock commerce platform's catalog: what a platform would hold that the CMS doesn't, price and stock. It is
 * built from the seed's products so the two agree, with stock made up from each id, the same on every run.
 */
export interface Variant {
  key: string;
  /** Option values in order, e.g. ["M", "Moss"]. */
  values: string[];
  stock: number;
}

export interface CatalogItem {
  id: string;
  title: string;
  handle: string;
  price: number;
  currency: "USD";
  variants: Variant[];
}

const hash = (text: string) => [...text].reduce((value, char) => (value * 31 + char.charCodeAt(0)) >>> 0, 7);

function combinations(options: { values: string[] }[]): string[][] {
  return options.reduce<string[][]>((all, option) => all.flatMap((prefix) => option.values.map((value) => [...prefix, value])), [[]]);
}

export const catalog: CatalogItem[] = products.map((product) => ({
  id: `fern-${product.slug}`,
  title: product.title,
  handle: product.slug,
  price: product.price,
  currency: "USD",
  variants: combinations(product.options).map((values) => {
    const key = values.length > 0 ? values.join(" / ") : "default";
    // Most things are in stock; one variant in seven has run out, and some are down to the last few.
    const seed = hash(`${product.slug}:${key}`);
    return { key, values, stock: seed % 7 === 0 ? 0 : seed % 5 === 0 ? 2 : 4 + (seed % 20) };
  }),
}));
