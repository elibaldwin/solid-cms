import { f, type InferFields, type InferStoredFields } from "./fields";
import { type } from "./types";

// Type-level fixture for MODEL-2: results are inferred from the content type and the projection.

const category = type("category", { name: f.text({ required: true }), slug: f.text() });
const product = type("product", {
  name: f.text({ required: true }),
  price: f.number(),
  image: f.asset(),
  category: f.ref(category, { select: { name: true } }),
  related: f.refs("product", { select: { name: true } }),
});

const props = {
  product: f.ref(product, { required: true, select: { name: true, image: true, category: { name: true, slug: true } } }),
  more: f.refs(product, { select: { price: true } }),
};
declare const resolved: InferFields<typeof props>;

export const projected: {
  name: string;
  imageUrl: string | undefined;
  categoryName: string | undefined;
  slug: string | undefined;
  prices: (number | undefined)[] | undefined;
  kind: "product";
} = {
  name: resolved.product.name,
  imageUrl: resolved.product.image?.url,
  categoryName: resolved.product.category?.name,
  slug: resolved.product.category?.slug,
  prices: resolved.more?.map((item) => item.price),
  kind: resolved.product.type,
};

// @ts-expect-error price was not selected
export const unselected = resolved.product.price;
// @ts-expect-error a projection can only name fields of the target type
export const unknownField = f.ref(product, { select: { nope: true } });
// @ts-expect-error a nested projection is only possible on a reference field
export const notARef = f.ref(product, { select: { name: { first: true } } });

// A reference to several types yields a union told apart by `type`.
const teaser = { item: f.refAny([product, category], { required: true, select: { product: { name: true, price: true }, category: { slug: true } } }) };
declare const teased: InferFields<typeof teaser>;
export const narrowed: number | string | undefined = teased.item.type === "product" ? teased.item.price : teased.item.slug;
// @ts-expect-error price exists only on the product side of the union
export const notNarrowed = teased.item.price;
// @ts-expect-error every target type needs its own projection, and only its own fields
export const wrongSelect = f.refAny([product, category], { select: { product: { name: true }, category: { price: true } } });

// What is written is ids, not the projected objects.
export const stored: InferStoredFields<typeof props> = { product: "id-1", more: ["id-2"] };
