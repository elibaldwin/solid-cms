/** A product as the commerce platform describes it: price, and stock per variant. */
export interface Offer {
  id: string;
  title: string;
  handle: string;
  price: number;
  variants: { key: string; values: string[]; stock: number }[];
}

/** The variant shown first: the first one in stock, or the first of all. The server and the browser agree on it. */
export const firstVariant = (offer: Offer | null | undefined) => offer?.variants.find((variant) => variant.stock > 0)?.key ?? offer?.variants[0]?.key ?? "default";

export const stockLabel = (stock: number) => (stock === 0 ? "Sold out" : stock <= 3 ? `Only ${stock} left` : "In stock");
