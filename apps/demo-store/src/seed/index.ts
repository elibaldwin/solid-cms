import { regionFragmentId } from "@cms/core";
import type { Block, RichTextDoc, RichTextNode } from "@cms/core";
import type { AssetLibrary } from "@cms/core/assets";
import type { Cms } from "@cms/core/server";
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { campaigns, stories } from "./content/stories";
import { photoAlt, photoCredits, photoPools, scenery } from "./photos";
import { collections, products } from "./products";

export const productId = (slug: string) => `product-${slug}`;
export const collectionId = (slug: string) => `collection-${slug}`;
const photoId = (name: string) => `photo-${name}`;
export const offerId = (slug: string) => `fern-${slug}`;

const DESCRIPTIONS: Record<string, string> = {
  shelter: "Tents, tarps and bivvies for a night out of the wind, from a two-pole classic to a shelter that weighs less than your lunch.",
  sleep: "Bags, mats and pillows for a warm night on cold ground, rated honestly and stuffed in Fernhill.",
  packs: "Daypacks to expedition sacks, with backs that fit and fabric that shrugs off a season in the heather.",
  outerwear: "Shells, insulation and fleece for the weather the Corrie Hills actually have, which is all of it.",
  footwear: "Boots, trail shoes and socks for wet ground and long days, resoled in our workshop when the time comes.",
  "camp-kitchen": "Stoves, pots and mugs for a hot meal and a better brew, made to be used for decades.",
  "light-and-tools": "Head torches, lanterns, knives and the small tools that get you home after dark.",
  water: "Bottles, flasks and filters for carrying water and making it safe to drink.",
};

const paragraphs = (texts: string[]): RichTextNode[] => texts.map((text) => ({ type: "paragraph", content: [{ type: "text", text }] }));
let blockCount = 0;
const block = (type: string, props: Block["props"] = {}, slots?: Block["slots"]): Block => ({ id: `n${(blockCount++).toString(36)}`, type, props, ...(slots ? { slots } : {}) });
const link = (ref: string) => ({ type: "internal" as const, ref });
const spacing = (size: number) => ({ token: `spacing.${size}` });

/**
 * Fernhill Supply's content: eight collections, 64 products, six journal stories, two campaigns and the pages around
 * them. Prices and stock are not here: they are the commerce platform's (commerce/catalog.ts).
 */
export async function seedStore(cms: Cms, assets: AssetLibrary): Promise<void> {
  blockCount = 0;
  const put = async (type: string, id: string, data: Record<string, unknown>) => {
    await cms.create(type, data, { id });
    await cms.publish(id);
  };

  const folder = fileURLToPath(new URL("../../assets/photos/", import.meta.url));
  for (const name of (await readdir(folder)).filter((file) => file.endsWith(".jpg")).sort()) {
    const key = name.replace(/\.jpg$/, "");
    await assets.upload({ name, data: new Uint8Array(await readFile(folder + name)) }, { id: photoId(key), folder: "Photos", alt: photoAlt[key] ?? "" });
    await assets.update(photoId(key), { credit: photoCredits[key], license: "CC0 1.0" });
  }

  for (const [index, collection] of collections.entries()) {
    await put("collection", collectionId(collection.slug), {
      title: collection.name,
      path: `/collections/${collection.slug}`,
      description: DESCRIPTIONS[collection.slug],
      hero: photoId(scenery[index % scenery.length]!),
      blocks: [block("CollectionGrid")],
    });
  }

  // Products first without their "complete the look" picks, which point at products that may not exist yet.
  const productData = (product: (typeof products)[number], index: number, full: boolean) => {
    const pool = photoPools[product.collection] ?? [];
    const gallery = [0, 1, 2].map((step) => photoId(pool[(index + step) % pool.length]!));
    return {
      title: product.title,
      path: `/products/${product.slug}`,
      tagline: product.tagline,
      collection: collectionId(product.collection),
      offer: offerId(product.slug),
      gallery: [...new Set(gallery)],
      description: { type: "doc", content: paragraphs(product.description) } satisfies RichTextDoc,
      specs: product.specs,
      options: product.options,
      activity: product.activity,
      weight: product.weight,
      released: product.released,
      ...(full ? { completeTheLook: product.completeTheLook.map(productId) } : {}),
      blocks: [
        block("Columns", { columns: 2, minWidth: "20rem", gap: spacing(8) }, {
          children: [block("ProductGallery"), block("Stack", { gap: spacing(4) }, { children: [block("ProductSummary"), block("VariantPicker"), block("AddToCart")] })],
        }),
      ],
    };
  };
  for (const [index, product] of products.entries()) await put("product", productId(product.slug), productData(product, index, false));
  for (const [index, product] of products.entries()) {
    const id = productId(product.slug);
    const blocks = (await cms.get(id))!.data.blocks;
    await cms.save(id, { ...productData(product, index, true), blocks });
    await cms.publish(id);
  }

  for (const [index, story] of stories.entries()) {
    const first = products.find((product) => product.collection === story.collections[0]);
    const body: RichTextNode[] = paragraphs(story.body);
    if (story.quote) body.splice(2, 0, { type: "embed", attrs: { block: { id: "quote", type: "PullQuote", props: { quote: story.quote.text, by: story.quote.by } } } });
    if (first) body.splice(Math.min(5, body.length), 0, { type: "embed", attrs: { block: { id: "shop", type: "ProductSpotlight", props: { offer: offerId(first.slug), note: first.tagline } } } });
    await put("story", `story-${story.slug}`, {
      title: story.title,
      path: `/journal/${story.slug}`,
      dek: story.dek,
      byline: story.author,
      date: story.date,
      hero: photoId(scenery[(index + 3) % scenery.length]!),
      body: { type: "doc", content: body },
      collections: story.collections.map(collectionId),
      blocks: [block("ProductGrid", { heading: "Shop the story", products: products.filter((product) => story.collections.includes(product.collection)).slice(0, 3).map((product) => productId(product.slug)) })],
    });
  }

  await put("landing", "page-about", {
    title: "About Fernhill",
    path: "/about",
    blocks: [
      block("Heading", { text: "Made and mended in Fernhill", level: "1" }),
      block("Text", { text: "Fernhill Supply started in 2009 in a lock-up behind the station, with one sewing machine and a mountain guide's list of everything that had ever failed her. We design everything we sell, sew much of it ourselves, and mend all of it." }),
      block("Text", { text: "The workshop is open to visitors on Saturdays. Bring something that needs fixing." }),
    ],
  });
  // A band an editor drops into a page with its own heading, words and link: the store's parameterized fragment.
  await put("fragment", "frag-feature-band", {
    name: "Feature band",
    blocks: [
      {
        id: "band",
        type: "Box",
        props: { element: "section" },
        styles: { "": { "background-color": { token: "color.moss" }, padding: { token: "spacing.8" }, "border-radius": { token: "radius.lg" } } },
        slots: {
          children: [
            { id: "bandheading", type: "Heading", props: { text: "Free repairs, for life", level: "2" } },
            { id: "bandtext", type: "Text", props: { text: "Anything we sewed, we will mend. Bring it to the workshop or post it to us." } },
            { id: "bandlink", type: "Button", props: { label: "Visit the workshop", to: link("page-about"), variant: "secondary" } },
          ],
        },
      },
    ],
    params: [
      { block: "bandheading", prop: "text", label: "Heading" },
      { block: "bandtext", prop: "text", label: "Words" },
      { block: "bandlink", prop: "label", label: "Link text" },
      { block: "bandlink", prop: "to", label: "Link to" },
    ],
  });
  const band = (heading?: string, text?: string, label?: string, to?: string): Block =>
    block("Fragment", {
      fragment: "frag-feature-band",
      ...(heading
        ? {
            overrides: {
              bandheading: { type: "Heading", props: { text: heading } },
              ...(text ? { bandtext: { type: "Text", props: { text } } } : {}),
              ...(label && to ? { bandlink: { type: "Button", props: { label, to: link(to) } } } : {}),
            },
          }
        : {}),
    });

  // The campaigns, as an editor would compose them: a photo, the story, products to shop, and the band.
  for (const [index, campaign] of campaigns.entries()) {
    const pagesBlocks: Block[] = [
      block("Hero", { title: campaign.headline, text: campaign.intro, image: photoId(index === 0 ? "ridge-pair" : "workshop-tools"), tone: "photo" }),
      ...campaign.sections.flatMap((section) => [
        block("Heading", { text: section.heading, level: "2" }),
        block("Text", { text: section.text }),
        block("ProductGrid", { products: products.filter((product) => product.collection === section.collection).slice(0, 3).map((product) => productId(product.slug)) }),
      ]),
      index === 0 ? band() : band("Bring it in, we'll look at it", "During repair week the workshop door is open every day, and the first fix is on us.", "Find the workshop", "page-about"),
      block("Text", { text: campaign.closing }),
    ];
    await put("landing", index === 0 ? "page-autumn" : "page-repair-week", { title: campaign.title, path: `/campaigns/${campaign.slug}`, blocks: pagesBlocks });
  }

  await put("landing", "page-checkout", { title: "Checkout", path: "/checkout", blocks: [block("Heading", { text: "Checkout", level: "1" }), block("Checkout")] });
  await put("landing", "page-thanks", { title: "Order placed", path: "/checkout/thanks", blocks: [block("Heading", { text: "Thank you", level: "1" }), block("OrderConfirmation")] });

  const newest = [...products].sort((a, b) => b.released.localeCompare(a.released)).slice(0, 4);
  await put("landing", "page-home", {
    title: "Fernhill Supply",
    path: "/",
    blocks: [
      block("Hero", { title: "Made for the Corrie Hills, mended for life", text: "Outdoor gear designed and sewn in Fernhill, and repaired here for as long as you keep it.", image: photoId("misty-valley"), to: link(collectionId("outerwear")), action: "Shop outerwear", tone: "photo" }),
      block("CollectionLinks", { heading: "Shop by what you need", collections: collections.map((collection) => collectionId(collection.slug)) }),
      block("ProductGrid", { heading: "New this season", products: newest.map((product) => productId(product.slug)) }),
      band("Free repairs, for life", "Anything we sewed, we will mend. That is not a slogan: it is a shelf of tents in the workshop with names on them.", "Read about repair week", "page-repair-week"),
      block("Journal"),
    ],
  });

  const shopItems = collections.map((collection) => ({ label: collection.name, to: link(collectionId(collection.slug)) }));
  await put("menu", "menu-main", { name: "main", items: [...shopItems, { label: "Journal", to: link(`story-${stories[0]!.slug}`) }] });
  await put("menu", "menu-footer", {
    name: "footer",
    items: [
      { label: "Shop", to: link("page-home"), children: shopItems },
      { label: "Fernhill", to: link("page-about"), children: [{ label: "About us", to: link("page-about") }, { label: "Repair week", to: link("page-repair-week") }, { label: "Autumn on the ridge", to: link("page-autumn") }] },
    ],
  });
  await put("fragment", regionFragmentId("header"), {
    name: "Site header",
    // The scheme switch has the id migration 0009 gives it in a database seeded before it.
    blocks: [block("Brand"), block("SiteMenu", { menu: "menu-main", look: "bar" }), block("CartDrawer"), { id: "scheme-toggle", type: "SchemeToggle", props: {} }],
    params: [],
  });
  await put("fragment", regionFragmentId("footer"), {
    name: "Site footer",
    blocks: [
      block("Columns", { columns: 2, minWidth: "18rem", gap: spacing(8) }, {
        children: [
          block("SiteMenu", { menu: "menu-footer", look: "columns" }),
          block("Text", { text: "Fernhill Supply, its hills, its workshop and its products are fictional: this is a demonstration store. Nothing is sold and nothing is charged." }),
        ],
      }),
    ],
    params: [],
  });
  await put("siteSettings", "settings", { siteName: "Fernhill Supply" });
}
