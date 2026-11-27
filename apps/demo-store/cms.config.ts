import { starterBlocks } from "@cms/blocks";
import { assetSelect, assetType, defineConfig, f, fragmentType, page, region, type, type AccessRule } from "@cms/core";
import { seo } from "@cms/seo";
import { component, deferred } from "@cms/solid";
import type { CatalogItem } from "./commerce/catalog";
import { tokens } from "./src/design/tokens";
import { islands } from "./src/islands";
import { commercePlugin } from "./src/plugins/commerce";

// Fernhill Supply: an outdoor gear store. The CMS holds what the store says about its products; price and stock are
// the commerce platform's, read through the "commerce" source (src/server/commerce.ts) with one call per page.

const name = f.text({ label: "Name", required: true });
const fragment = fragmentType();
const ACTIVITIES = ["hiking", "camping", "climbing", "everyday"] as const;

const collection = page("collection", {
  label: "Collection",
  route: "/collections/:slug",
  fields: { title: name, description: f.text(), hero: f.asset({ label: "Photo", accept: "image/*" }) },
  allow: ["CollectionGrid", "Hero", "ProductGrid", "Text", "Heading", "Columns", "Stack", "Box", "Spacer", "Divider", "Fragment"],
  templates: [{ name: "collection", label: "Collection", description: "Its products, filtered and sorted from the address.", blocks: [{ type: "CollectionGrid" }] }],
});
const product = page("product", {
  label: "Product",
  route: "/products/:slug",
  fields: {
    title: name,
    tagline: f.text(),
    collection: f.ref(collection, { required: true, select: { title: true, path: true } }),
    offer: f.external<CatalogItem>("commerce", { label: "Commerce product", required: true, help: "The product in the commerce platform: its price and stock come from there." }),
    gallery: f.refs(assetType, { label: "Photos", select: assetSelect }),
    description: f.richText(),
    specs: f.array(f.object({ label: f.text({ required: true }), value: f.text({ required: true }) }), { default: [] }),
    options: f.array(f.object({ name: f.text({ required: true }), values: f.array(f.text({ required: true }), { default: [] }) }), { label: "Options", default: [] }),
    activity: f.select(ACTIVITIES, { default: "everyday" }),
    weight: f.number({ label: "Weight in grams" }),
    released: f.date(),
    completeTheLook: f.refs("product", { label: "Complete the look", max: 4, select: { title: true, path: true, tagline: true, offer: true, gallery: assetSelect } }),
  },
  allow: ["ProductGallery", "ProductSummary", "VariantPicker", "AddToCart", "Columns", "Stack", "Box", "Text", "Divider"],
  templates: [
    {
      name: "product",
      label: "Product page",
      description: "Photos beside the name, price, options and the basket button.",
      blocks: [{ type: "Columns", props: { columns: 2, minWidth: "20rem" }, slots: { children: [{ type: "ProductGallery" }, { type: "Stack", slots: { children: [{ type: "ProductSummary" }, { type: "VariantPicker" }, { type: "AddToCart" }] } }] } }],
    },
  ],
});
const story = page("story", {
  label: "Journal story",
  route: "/journal/:slug",
  fields: {
    title: f.text({ label: "Title", required: true }),
    dek: f.text(),
    byline: f.text({ required: true }),
    date: f.date({ required: true }),
    hero: f.asset({ label: "Photo", accept: "image/*" }),
    body: f.richText({ required: true, embeds: ["PullQuote", "ProductSpotlight"] }),
    collections: f.refs(collection, { label: "Shop the story", select: { title: true, path: true } }),
  },
  allow: ["ProductGrid", "ProductSpotlight", "Text", "Divider"],
});

const teaser = { title: true, path: true, tagline: true, offer: true, gallery: assetSelect } as const;
const self = (select: Record<string, unknown>) => f.query(product, { select: select as never, where: { id: { page: "id" } }, limit: 1 });

const hero = component(deferred(() => import("./src/components/Hero")), {
  name: "Hero",
  mode: "static",
  group: "Store",
  props: { title: f.text({ required: true }), text: f.text(), image: f.asset({ accept: "image/*" }), to: f.link(), action: f.text({ label: "Button text" }), tone: f.select(["photo", "pine", "oat"], { default: "photo" }) },
});
const productCard = component(deferred(() => import("./src/components/ProductCard")), {
  name: "ProductCard",
  label: "Product card",
  mode: "static",
  group: "Store",
  props: { product: f.ref(product, { required: true, select: teaser }) },
});
const productGrid = component(deferred(() => import("./src/components/ProductGrid")), {
  name: "ProductGrid",
  label: "Product grid",
  mode: "static",
  group: "Store",
  props: { heading: f.text(), products: f.refs(product, { required: true, min: 1, select: teaser }) },
});
const spotlight = component(deferred(() => import("./src/components/ProductSpotlight")), {
  name: "ProductSpotlight",
  label: "Product spotlight",
  mode: "static",
  group: "Store",
  props: { offer: f.external<CatalogItem>("commerce", { label: "Product", required: true }), note: f.text({ label: "Why we like it" }) },
});
const collectionGrid = component(deferred(() => import("./src/components/CollectionGrid")), {
  name: "CollectionGrid",
  label: "Collection grid",
  mode: "static",
  group: "Store",
  props: {
    products: f.query(product, {
      select: { ...teaser, activity: true, weight: true },
      where: { collection: { page: "id" }, activity: { url: "activity" } },
      orderBy: { title: "asc" },
      limit: 12,
      page: { url: "page" },
      sort: { url: "sort", options: { newest: { released: "desc" }, lightest: { weight: "asc" }, name: { title: "asc" } }, default: "newest" },
    }),
  },
});
const collectionLinks = component(deferred(() => import("./src/components/CollectionLinks")), {
  name: "CollectionLinks",
  label: "Collections",
  mode: "static",
  group: "Store",
  props: { heading: f.text(), collections: f.refs(collection, { required: true, min: 1, select: { title: true, path: true, hero: true } }) },
});
const journal = component(deferred(() => import("./src/components/Journal")), {
  name: "Journal",
  label: "From the journal",
  mode: "static",
  group: "Store",
  props: { heading: f.text({ default: "From the journal" }), stories: f.query(story, { select: { title: true, dek: true, path: true, date: true, hero: true }, orderBy: { date: "desc" }, limit: 3 }) },
});
const summary = component(deferred(() => import("./src/components/ProductSummary")), {
  name: "ProductSummary",
  label: "Product name and price",
  mode: "static",
  group: "Product page",
  props: { product: self({ title: true, tagline: true, offer: true, collection: { title: true, path: true } }) },
});
const gallery = component(islands.ProductGallery, {
  name: "ProductGallery",
  label: "Photos, with zoom",
  mode: "interactive",
  group: "Product page",
  props: { product: self({ title: true, gallery: assetSelect }) },
});
const picker = component(islands.VariantPicker, {
  name: "VariantPicker",
  label: "Options",
  mode: "interactive",
  group: "Product page",
  props: { product: self({ title: true, options: true, offer: true }) },
});
const addToCart = component(islands.AddToCart, {
  name: "AddToCart",
  label: "Add to basket",
  mode: "interactive",
  group: "Product page",
  props: { product: self({ title: true, path: true, offer: true, gallery: assetSelect }) },
});
const checkout = component(islands.Checkout, { name: "Checkout", mode: "interactive", group: "Site", props: { note: f.text({ default: "This is a demo: nothing is charged and nothing is sent." }) } });
const confirmation = component(islands.OrderConfirmation, { name: "OrderConfirmation", label: "Order confirmation", mode: "interactive", group: "Site", props: {} });
// The header and footer: one component each, with fields of their own, drawn on every page (REGION-1).
const link = { label: f.text({ required: true }), to: f.link({ required: true }) };
const header = component(islands.Header, {
  name: "Header",
  label: "Site header",
  mode: "interactive",
  group: "Site",
  props: {
    tagline: f.text({ default: "Outdoor gear, made and mended in Fernhill" }),
    links: f.array(f.object(link), { label: "Menu", help: "The bar in the header, and the menu on a phone.", default: [] }),
    schemeSwitch: f.boolean({ label: "Show the light and dark switch", default: true }),
  },
});
const footer = component(deferred(() => import("./src/components/Footer")), {
  name: "Footer",
  label: "Site footer",
  mode: "static",
  group: "Site",
  props: {
    groups: f.array(f.object({ heading: f.text({ required: true }), to: f.link(), links: f.array(f.object(link), { default: [] }) }), { label: "Columns of links", default: [] }),
    note: f.multiline({ label: "Note" }),
  },
});
const pullQuote = component(deferred(() => import("./src/components/PullQuote")), {
  name: "PullQuote",
  label: "Pull quote",
  mode: "static",
  group: "Store",
  props: { quote: f.text({ required: true }), by: f.text({ label: "Said by" }) },
});

const starter = starterBlocks();
const generic = [starter.Box, starter.Stack, starter.Columns, starter.Grid, starter.Spacer, starter.Divider, starter.Heading, starter.Text, starter.Image, starter.Button, starter.Video];
const own = [hero, productCard, productGrid, spotlight, collectionGrid, collectionLinks, journal, summary, gallery, picker, addToCart, checkout, confirmation, pullQuote];

const signedIn: AccessRule = ({ user }) => user !== null;
const admin: AccessRule = ({ user }) => user?.role === "admin";

export default defineConfig({
  tokens,
  // The header and footer are layout regions: one fragment each, edited in place from any page (LAYOUT-1).
  layout: { regions: { header: region({ label: "Site header", component: header }), footer: region({ label: "Site footer", component: footer }) } },
  plugins: [commercePlugin(), seo()],
  // A reader can pick a scheme (SITE-4): the tokens follow this attribute, and the editor's preview sets it.
  editor: {
    theme: { productName: "Fernhill Supply", logo: "/brand/mark.svg", accent: { light: "#24503c", dark: "#8fcfa9" } },
    colorScheme: { attribute: "data-scheme" },
    // The Insert panel: the store's own components first, the product page's parts folded (INSERT-1, INSERT-4).
    insert: [{ name: "Store" }, { name: "Content" }, { name: "Layout" }, { name: "Product page", folded: true }],
  },
  access: { "*": { create: signedIn, update: signedIn, publish: admin } },
  types: [
    fragment,
    type("siteSettings", { siteName: f.text({ required: true }) }, { singleton: true }),
  ],
  components: [...own, ...generic, header, footer],
  pages: [
    collection,
    product,
    story,
    page("landing", {
      label: "Page",
      route: "/*path",
      fields: { title: f.text({ required: true }) },
      allow: [...own.map((def) => def.name), ...generic.map((def) => def.name)],
      templates: [
        {
          name: "campaign",
          label: "Campaign",
          description: "A photo, a few words and products to shop.",
          blocks: [{ type: "Hero", props: { title: "A new campaign", tone: "photo" } }, { type: "Text", props: { text: "Say what it is about in a sentence or two." } }],
        },
      ],
    }),
  ],
});
