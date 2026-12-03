import { instrument } from "../db/instrument";
import { defineConfig } from "../config/define";
import { page, type CmsConfigInput } from "../schema/config";
import type { ComponentDef, SlotMap } from "../schema/component";
import { f, type FieldMap, type LooseSelect } from "../schema/fields";
import { type } from "../schema/types";
import { createCms } from "../server";
import { syncSchema } from "../migrate/sync";
import { snapshotOf } from "../migrate/snapshot";
import { createTestDb } from "./db";

export const comp = <P extends FieldMap>(name: string, props: P, slots: SlotMap = {}): ComponentDef<string, P, SlotMap, null> => ({
  name,
  mode: "static",
  props,
  slots,
  impl: null,
});

export const category = type("category", { name: f.text({ required: true }), slug: f.text(), secret: f.text() });
export const product = type("product", {
  name: f.text({ required: true }),
  price: f.number(),
  description: f.text(),
  image: f.asset(),
  category: f.ref(category, { select: { name: true } }),
  related: f.refs("product", { select: { name: true } }),
});
export const settings = type("siteSettings", { siteName: f.text({ required: true }), logo: f.asset() }, { singleton: true });

export const DEPTH = 6;
/** node1 -> node2 -> ... -> node6, each with a label and a field no projection asks for. */
export const chainTypes = Array.from({ length: DEPTH }, (_unused, index) =>
  type(`node${index + 1}`, {
    label: f.text({ required: true }),
    unused: f.text(),
    ...(index + 1 < DEPTH ? { next: f.ref(`node${index + 2}`, { select: { label: true } }) } : {}),
  }),
);
const chainSelect = (depth: number): LooseSelect => (depth <= 1 ? { label: true } : { label: true, next: chainSelect(depth - 1) });
const chainComponents = [1, 3, 6].map((depth) => comp(`Chain${depth}`, { link: f.ref("node1", { select: chainSelect(depth) }) }));

export const components = [
  comp("Text", { body: f.text({ required: true }), size: f.select(["s", "m", "l"], { default: "m" }) }),
  comp("Section", { heading: f.text() }, { children: {} }),
  comp("Grid", {}, { cells: { allow: ["ProductCard"], min: 1, max: 3 } }),
  comp("ProductCard", {
    product: f.ref(product, { select: { name: true, price: true, image: true, category: { name: true, slug: true } } }),
    showPrice: f.boolean({ default: true }),
  }),
  comp("Carousel", { products: f.refs(product, { select: { name: true } }) }),
  comp("Features", { items: f.array(f.object({ title: f.text({ required: true }), product: f.ref(product, { select: { name: true } }) })) }),
  comp("Cta", { label: f.text({ required: true }), to: f.link() }),
  comp("Teaser", { item: f.refAny([product, category], { select: { product: { name: true, price: true }, category: { name: true, slug: true } } }) }),
  comp("Mixed", { items: f.refsAny([product, category], { select: { product: { name: true }, category: { name: true } } }) }),
  ...chainComponents,
];

export const landingPage = page("landingPage", {
  route: "/*path",
  fields: { title: f.text({ required: true }), hero: f.asset(), publishedOn: f.date(), accent: f.token("color") },
  allow: components.filter((def) => def.name !== "ProductCard"),
});

export const input = { types: [category, product, settings, ...chainTypes], pages: [landingPage], components } satisfies CmsConfigInput<null>;
export const config = defineConfig(input);

export async function setup(custom = config) {
  // Every test file with the same config starts from a copy of one synced template database.
  const raw = await createTestDb({ template: { key: JSON.stringify(snapshotOf(custom)), build: async (db) => void (await syncSchema(db, custom)) } });
  const { db, log } = instrument(raw);
  return { cms: createCms({ config: custom, db }), db, log, raw };
}

let counter = 0;
export const block = (type: string, props: Record<string, unknown> = {}, slots?: Record<string, unknown[]>) => ({
  id: `b${counter++}`,
  type,
  props,
  ...(slots ? { slots } : {}),
});

/** The entries a page's tags name: an entry's own tag, or one of its views (`<id>~<view>`); not a list's or a global's. */
export const entriesOf = (deps: readonly string[]) => [...new Set(deps.filter((tag) => !/^[lg]:/.test(tag)).map((tag) => tag.split("~")[0]!))].sort();
/** Whether a page carries a list's tag keyed by this value, or, with none, a list's own tag. */
export const listed = (deps: readonly string[], value?: string) => deps.some((tag) => tag.startsWith("l:") && (value === undefined ? tag.split(":").length === 2 : tag.endsWith(`:${value}`)));
/** Whether a purge of these tags reaches a page that carries these. */
export const reaches = (deps: readonly string[], tags: readonly string[]) => deps.some((tag) => tags.includes(tag));
