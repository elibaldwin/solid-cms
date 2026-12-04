import type { Block, RichTextDoc } from "@cms/core";
import type { AssetLibrary } from "@cms/core/assets";
import type { Cms } from "@cms/core/server";
import { demoPhoto } from "./photo";

const text = (...paragraphs: string[]): RichTextDoc => ({
  type: "doc",
  content: paragraphs.map((paragraph) => ({ type: "paragraph", content: [{ type: "text", text: paragraph }] })),
});

let next = 0;
const block = (type: string, props: Block["props"] = {}, slots?: Block["slots"], styles?: Block["styles"]): Block => ({
  id: `b${(next++).toString(36)}`,
  type,
  props,
  ...(slots ? { slots } : {}),
  ...(styles ? { styles } : {}),
});

/** A small hand-written dataset. Ids are fixed so that rendered output is stable. */
export async function seedDemo(cms: Cms, assets: AssetLibrary): Promise<void> {
  next = 0;
  const put = async (type: string, id: string, data: Record<string, unknown>) => {
    await cms.create(type, data, { id });
    await cms.publish(id);
  };

  await put("siteSettings", "settings", { siteName: "Solid Goods", tagline: "Structure in code, content in Postgres.", footerText: "Built with a code-first CMS." });
  await put("asset", "asset-mug", { url: "/demo/mug.svg", mime: "image/svg+xml", width: 120, height: 90, alt: "A blue mug" });
  // An uploaded photograph, which the media route can resize and crop. The mug above is only a URL.
  await assets.upload({ name: "harbor.jpg", data: await demoPhoto() }, { id: "asset-harbor", alt: "A harbor at sunrise", folder: "Photos" });
  await assets.update("asset-harbor", { credit: "Drawn for this demo", license: "CC0", focalX: 0.3, focalY: 0.6 });
  await put("category", "cat-kitchen", { name: "Kitchen", slug: "kitchen" });
  await put("category", "cat-travel", { name: "Travel", slug: "travel" });
  await put("product", "prod-mug", { name: "Mug", slug: "mug", price: 12, description: "Holds coffee.", image: "asset-mug", category: "cat-kitchen" });
  await put("product", "prod-tote", { name: "Tote", slug: "tote", price: 18.5, category: "cat-travel", related: ["prod-mug"] });
  await put("product", "prod-cap", { name: "Cap", slug: "cap", price: 22, category: "cat-travel", related: ["prod-tote", "prod-mug"] });
  const more = ["Notebook", "Pen", "Sticker pack", "Water bottle", "Backpack", "Socks", "Poster", "Keychain", "Lanyard"];
  for (const [index, name] of more.entries()) {
    const slug = name.toLowerCase().replace(/ /g, "-");
    await put("product", `prod-${slug}`, { name, slug, price: 3 + index * 2.5, category: index % 2 === 0 ? "cat-travel" : "cat-kitchen" });
  }
  // Used only by the cache test, so that publishing them doesn't disturb the other pages.
  await put("category", "cat-cache", { name: "Cached category", slug: "cached" });
  await put("product", "prod-cache", { name: "Cached product", slug: "cached-product", price: 1, category: "cat-cache" });
  await put("author", "author-ada", { name: "Ada", bio: "Writes about content modeling.", handle: "ada", posts: 2 });
  await put("blogPost", "post-hello", {
    title: "Hello, structured content",
    slug: "hello",
    body: text("Schemas live in code.", "Content lives in the database."),
    author: "author-ada",
    tags: ["cms", "solid"],
    publishedOn: "2026-01-15",
  });

  await put("landingPage", "page-about", {
    title: "About",
    path: "/about",
    blocks: [
      block("Hero", { title: "About" }),
      block("Section", { heading: "In numbers" }, {
        children: [
          block("RichText", { body: text("This page has no interactive blocks.", "It loads no component code.") }),
          block("StatList", {}, {
            stats: [block("Stat", { label: "Wrappers", value: "0" }), block("Stat", { label: "Round trips", value: "1" })],
          }),
        ],
      }),
    ],
  });
  await put("landingPage", "page-home", {
    title: "Home",
    path: "/",
    blocks: [
      block("Hero", { title: "A code-first visual CMS", subtitle: "Structure in code, content in Postgres." }, undefined, {
        "": { "background-color": { token: "color.surface" }, padding: { token: "spacing.6" }, "border-radius": { token: "radius.md" } },
        md: { padding: { token: "spacing.8" } },
      }),
      block("Section", { heading: "Questions" }, {
        children: [
          block("RichText", {
            body: {
              type: "doc",
              content: [
                {
                  type: "paragraph",
                  content: [
                    { type: "text", text: "Static blocks ship " },
                    { type: "text", text: "no", marks: [{ type: "bold" }] },
                    { type: "text", text: " JavaScript & stay plain <html>." },
                  ],
                },
              ],
            },
          }),
          block(
            "Accordion",
            {
              items: [
                { title: "Is it fast?", body: "Only interactive blocks hydrate." },
                { title: "Is it typed?", body: "Schemas are TypeScript." },
              ],
            },
            undefined,
            { "": { "max-width": { raw: "40rem" } }, ":hover": { "background-color": { token: "color.surface" } } },
          ),
        ],
      }),
      block("Button", { label: "About this site", to: { type: "internal", ref: "page-about" } }),
      block("Newsletter", {}),
    ],
  });
  await put("landingPage", "page-shop", {
    title: "Shop",
    path: "/shop",
    blocks: [
      block("Hero", { title: "Shop" }),
      block("Grid", {}, {
        cells: [
          block("ProductCard", { product: "prod-mug" }),
          block("ProductCard", { product: "prod-tote" }),
          block("ProductCard", { product: "prod-cap", showPrice: false }),
        ],
      }),
      block("ProductCarousel", { products: ["prod-mug", "prod-tote", "prod-cap"] }, undefined, {
        "": { padding: { token: "spacing.4" }, color: { token: "color.brand" } },
      }),
    ],
  });
  await put("landingPage", "page-tabs", {
    title: "Tabs",
    path: "/tabs",
    blocks: [
      block("Tabs", { labels: ["Story", "Product", "Nested"] }, {
        panels: [
          block("RichText", { body: text("Static content inside an interactive block.") }),
          block("ProductCard", { product: "prod-mug" }),
          block("Section", { heading: "Nested" }, { children: [block("Disclosure", { summary: "Inner island", details: "Hydrated on its own." })] }),
        ],
      }),
      block("Disclosure", { summary: "More", details: "Revealed between its siblings." }),
      block("RichText", { body: text("A static block after the disclosure.") }),
    ],
  });
  await put("landingPage", "page-sandbox", {
    title: "Sandbox",
    path: "/sandbox",
    blocks: [
      block("Hero", { title: "Sandbox", subtitle: "Editor tests change this page." }, undefined, { "": { color: { token: "color.brand" } } }),
      block("Section", { heading: "Cards" }, { children: [block("ProductCard", { product: "prod-tote" }), block("RichText", { body: text("Untouched.") })] }),
      block("StatList", {}, { stats: [block("Stat", { label: "Edits", value: "0" })] }),
    ],
  });
  await put("landingPage", "page-cache-test", { title: "Cache test", path: "/cache-test", blocks: [block("ProductCard", { product: "prod-cache" })] });
  await put("blogPage", "page-blog-hello", {
    title: "Hello, structured content",
    path: "/blog/hello",
    post: "post-hello",
    blocks: [block("Image", { image: "asset-mug" }), block("Button", { label: "Browse the shop", to: { type: "internal", ref: "page-shop" } })],
  });
  await put("productPage", "page-product-mug", {
    title: "Mug",
    path: "/products/mug",
    product: "prod-mug",
    feedId: "FEED-MUG",
    blocks: [block("RichText", { body: text("Dishwasher safe.") })],
  });

  // For the style editor's tests alone. Its blocks have fixed ids, and it comes last so no other page's ids move.
  await put("landingPage", "page-style-lab", {
    title: "Style lab",
    path: "/style-lab",
    blocks: [
      { id: "labhero", type: "Hero", props: { title: "Style lab", subtitle: "Style editor tests change this page." } },
      {
        id: "labbox",
        type: "Section",
        props: { heading: "Boxes" },
        slots: {
          children: [
            { id: "labone", type: "RichText", props: { body: text("One.") } },
            { id: "labtwo", type: "RichText", props: { body: text("Two.") } },
          ],
        },
      },
      { id: "labbutton", type: "Button", props: { label: "A button", to: { type: "internal", ref: "page-about" } } },
    ],
  });

  // A journal: more posts, each with its page, and a page that lists them with a query. Fixed block ids, as above.
  await put("author", "author-lin", { name: "Lin", bio: "Writes about queries." });
  const posts: [slug: string, title: string, author: string, publishedOn: string][] = [
    ["tokens", "Design tokens, end to end", "author-ada", "2026-02-10"],
    ["queries", "Lists that fill themselves", "author-lin", "2026-03-05"],
    ["islands", "Islands of interactivity", "author-ada", "2026-04-01"],
    ["drafts", "Drafts and previews", "author-lin", "2026-05-12"],
  ];
  for (const [slug, title, author, publishedOn] of posts) {
    await put("blogPost", `post-${slug}`, { title, slug, body: text(`${title}.`), author, tags: ["cms"], publishedOn });
    await put("blogPage", `page-blog-${slug}`, { title, path: `/blog/${slug}`, post: `post-${slug}`, blocks: [] });
  }
  // Used only by the query cache test: a category with nothing in it yet, and the page that lists it.
  await put("category", "cat-list", { name: "Listed", slug: "listed" });
  await put("landingPage", "page-cache-list", {
    title: "Cache list",
    path: "/cache-list",
    blocks: [{ id: "cachelist", type: "ProductList", props: { heading: "Listed products", category: "cat-list" } }],
  });
  // The first post's text shows what rich text can hold. It is written here, once the page it links to exists.
  await cms.save("post-hello", {
    title: "Hello, structured content",
    slug: "hello",
    author: "author-ada",
    tags: ["cms", "solid"],
    publishedOn: "2026-01-15",
    body: {
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "Schemas live in code." }] },
        {
          type: "paragraph",
          content: [
            { type: "text", text: "Content lives in the database. " },
            { type: "text", text: "Browse the shop", marks: [{ type: "link", attrs: { ref: "page-shop" } }] },
            { type: "text", text: ", or read " },
            { type: "text", text: "the docs", marks: [{ type: "bold" }, { type: "link", attrs: { href: "https://example.com/docs" } }] },
            { type: "text", text: "." },
          ],
        },
        { type: "image", attrs: { asset: "asset-harbor" } },
        { type: "embed", attrs: { block: { id: "helloquote", type: "PullQuote", props: { quote: "Structure in code, content in Postgres.", by: "The handbook" } } } },
        { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "What you get" }] },
        {
          type: "bulletList",
          content: ["One statement per page", "No script for static pages"].map((item) => ({ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: item }] }] })),
        },
        { type: "embed", attrs: { block: { id: "hellocard", type: "ProductCard", props: { product: "prod-mug" } } } },
      ],
    },
  });
  await cms.publish("post-hello");

  // The header's menu. Every page shows it, so tests read it and leave it alone.
  const to = (ref: string) => ({ type: "internal", ref });
  await put("menu", "menu-main", {
    name: "main",
    items: [
      { label: "About", to: to("page-about") },
      { label: "Shop", to: to("page-shop"), children: [{ label: "Mug", to: to("page-product-mug") }] },
      { label: "Tabs", to: to("page-tabs") },
      { label: "Blog", to: to("page-blog-hello") },
      { label: "Docs", to: { type: "external", url: "https://example.com/docs" } },
    ],
  });
  // Used only by the menu tests, which change this menu. One page shows it, in a block.
  await put("menu", "menu-lab", {
    name: "lab",
    items: [
      { label: "About", to: to("page-about") },
      { label: "Shop", to: to("page-shop") },
      { label: "Tabs", to: to("page-tabs") },
    ],
  });
  await put("landingPage", "page-menu-lab", { title: "Menu lab", path: "/menu-lab", blocks: [{ id: "menulabnav", type: "SiteMenu", props: { menu: "menu-lab" } }] });

  // A page made only of the starter blocks: layout from tokens, and a form that needs no script.
  await put("landingPage", "page-starter", {
    title: "Starter blocks",
    path: "/starter",
    blocks: [
      {
        id: "starterintro",
        type: "Box",
        props: { element: "section" },
        slots: {
          children: [
            { id: "starterheading", type: "Heading", props: { text: "Built from starter blocks", level: "1" } },
            { id: "startertext", type: "Text", props: { text: "Boxes, stacks and columns, with gaps from the spacing scale." } },
          ],
        },
      },
      {
        id: "startercolumns",
        type: "Columns",
        props: { columns: 3, minWidth: "12rem", gap: { token: "spacing.6" } },
        slots: {
          children: ["One", "Two", "Three"].map((word, index) => ({
            id: `startercol${index}`,
            type: "Stack",
            props: { gap: { token: "spacing.2" } },
            slots: {
              children: [
                { id: `startercolh${index}`, type: "Heading", props: { text: word, level: "3" } },
                { id: `startercolt${index}`, type: "Text", props: { text: `Column ${word.toLowerCase()}.` } },
              ],
            },
          })),
        },
      },
      { id: "starterspace", type: "Spacer", props: { size: { token: "spacing.8" } } },
      { id: "starterrule", type: "Divider", props: {} },
      { id: "starterform", type: "Form", props: { name: "contact" } },
    ],
  });
  // Used only by the starter block tests, which change its draft. Its frames point at other sites, so it is not one of the checked pages.
  await put("landingPage", "page-starter-lab", {
    title: "Starter lab",
    path: "/starter-lab",
    blocks: [
      {
        id: "labstack",
        type: "Stack",
        props: { direction: "row", gap: { token: "spacing.4" } },
        slots: { children: [{ id: "labstacka", type: "Text", props: { text: "Left" } }, { id: "labstackb", type: "Text", props: { text: "Right" } }] },
      },
      { id: "labvideo", type: "Video", props: { url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", title: "A music video" } },
      { id: "labmap", type: "Embed", props: { url: "https://www.openstreetmap.org/#map=14/52.37000/4.89000", title: "Where we are", shape: "4:3" } },
      { id: "lablink", type: "Embed", props: { url: "https://example.com/widget", title: "Not on the list" } },
    ],
  });
  // Used only by the rich text tests, which change its draft.
  await put("landingPage", "page-text-lab", {
    title: "Text lab",
    path: "/text-lab",
    blocks: [{ id: "textlabbody", type: "RichText", props: { body: text("Edit me.") } }],
  });
  // Used only by SAME-5's test, which clicks its text to edit and changes nothing.
  const said = (words: string) => ({ type: "paragraph", content: [{ type: "text", text: words }] });
  const item = (...content: object[]) => ({ type: "listItem", content });
  await put("landingPage", "page-same-lab", {
    title: "Same lab",
    path: "/same-lab",
    blocks: [
      {
        id: "samelabbody",
        type: "RichText",
        props: {
          body: {
            type: "doc",
            content: [
              said("Tide tables for the week."),
              { type: "paragraph" },
              { type: "heading", attrs: { level: 3 } },
              said("Low water at six."),
              { type: "paragraph", content: [{ type: "text", text: "High water at noon." }, { type: "hardBreak" }] },
              { type: "paragraph", content: [{ type: "text", text: "Ropes" }, { type: "hardBreak" }, { type: "hardBreak" }, { type: "text", text: "Fenders" }] },
              { type: "bulletList", content: [item(said("Buoys")), item({ type: "paragraph" }), item(said("Cleats"))] },
              { type: "orderedList", content: [item(said("Cast off")), item(said("Steer"), { type: "bulletList", content: [item(said("To port"))] })] },
              { type: "blockquote", content: [said("Red sky at night.")] },
              { type: "blockquote", content: [{ type: "paragraph" }] },
              { type: "codeBlock", content: [{ type: "text", text: "knots = 12\n" }] },
              { type: "horizontalRule" },
              { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Moorings" }] },
              said("The end."),
            ],
          },
        },
      },
    ],
  });
  // Used only by the asset tests, which change its draft.
  await put("landingPage", "page-asset-lab", {
    title: "Asset lab",
    path: "/asset-lab",
    blocks: [
      { id: "assetlabimage", type: "Image", props: { image: "asset-mug" } },
      { id: "assetlabbox", type: "Section", props: { heading: "Backdrop" }, slots: { children: [] } },
    ],
  });
  // Used only by the editor's query test, which changes its draft.
  await put("landingPage", "page-query-lab", {
    title: "Query lab",
    path: "/query-lab",
    blocks: [{ id: "querylablist", type: "LatestPosts", props: { heading: "Lab posts", count: 2 } }],
  });
  await put("landingPage", "page-journal", {
    title: "Journal",
    path: "/journal",
    blocks: [
      { id: "journalhero", type: "Hero", props: { title: "Journal" } },
      { id: "journalphoto", type: "Image", props: { image: "asset-harbor", ratio: "16:9" } },
      { id: "journallatest", type: "LatestPosts", props: { heading: "Latest posts", count: 2, excerpts: true } },
    ],
  });

  // Fragments: block trees that are entries of their own, placed wherever they are needed.
  // A badge inside a promo, so there is a fragment in a fragment; the promo is placed twice, with different parameters.
  await put("fragment", "frag-badge", {
    name: "Shop badge",
    blocks: [{ id: "badgebutton", type: "Button", props: { label: "See the shop", to: { type: "internal", ref: "page-shop" } } }],
    params: [{ block: "badgebutton", prop: "label", label: "Button label" }, { block: "badgebutton", prop: "to", label: "Button link" }],
  });
  await put("fragment", "frag-promo", {
    name: "Product promo",
    blocks: [
      {
        id: "promobox",
        type: "Section",
        props: { heading: "Featured" },
        styles: { "": { padding: { token: "spacing.6" }, "background-color": { token: "color.surface" } } },
        slots: {
          children: [
            { id: "promocard", type: "ProductCard", props: { product: "prod-mug" } },
            // An interactive block: each place the promo is used hydrates one of its own.
            { id: "promowhy", type: "Disclosure", props: { summary: "Why this one?", details: "Because we use it every day." } },
            { id: "promobadge", type: "Fragment", props: { fragment: "frag-badge", overrides: { badgebutton: { type: "Button", props: { label: "Browse everything" } } } } },
          ],
        },
      },
    ],
    params: [
      { block: "promobox", prop: "heading", label: "Heading" },
      { block: "promocard", prop: "product", label: "Product" },
      { block: "promowhy", prop: "summary", label: "Question" },
    ],
  });
  await put("landingPage", "page-fragments", {
    title: "Fragments",
    path: "/fragments",
    blocks: [
      { id: "fraghero", type: "Hero", props: { title: "Fragments", subtitle: "One promo, placed twice." } },
      { id: "fragfirst", type: "Fragment", props: { fragment: "frag-promo" } },
      {
        id: "fragsecond",
        type: "Fragment",
        props: { fragment: "frag-promo", overrides: { promobox: { type: "Section", props: { heading: "For the road" } }, promocard: { type: "ProductCard", props: { product: "prod-tote" } }, promowhy: { type: "Disclosure", props: { summary: "Why a tote?" } } } },
      },
    ],
  });
  // The site's footer: a fragment the settings point at, shown on every page.
  await put("fragment", "frag-footer", {
    name: "Footer",
    blocks: [{ id: "footerlink", type: "Button", props: { label: "About this site", to: { type: "internal", ref: "page-about" } } }],
    params: [],
  });
  await cms.save("settings", { ...(await cms.get("settings"))!.data, footer: "frag-footer" });
  await cms.publish("settings");

  // Fragments and a page for the editor's tests to change. Nothing else shows them.
  await put("fragment", "frag-lab-note", {
    name: "Lab note",
    blocks: [
      { id: "notebox", type: "Section", props: { heading: "A note" }, slots: { children: [{ id: "notetext", type: "RichText", props: { body: text("Shared words.") } }, { id: "notebutton", type: "Button", props: { label: "Read on", to: { type: "internal", ref: "page-about" } } }] } },
    ],
    params: [{ block: "notebox", prop: "heading", label: "Heading" }, { block: "notebutton", prop: "to", label: "Link" }],
  });
  await put("fragment", "frag-lab-card", { name: "Lab card", blocks: [{ id: "labcard", type: "ProductCard", props: { product: "prod-mug" } }], params: [{ block: "labcard", prop: "product", label: "Product" }] });
  await put("landingPage", "page-fragment-lab", {
    title: "Fragment lab",
    path: "/fragment-lab",
    blocks: [
      { id: "fraglabhero", type: "Hero", props: { title: "Fragment lab", subtitle: "Fragment tests change this page." } },
      { id: "fraglabnote", type: "Fragment", props: { fragment: "frag-lab-note", overrides: { notebox: { type: "Section", props: { heading: "This page's note" } } } } },
      { id: "fraglabplain", type: "Section", props: { heading: "Plain blocks" }, slots: { children: [{ id: "fraglabone", type: "RichText", props: { body: text("One.") } }, { id: "fraglabtwo", type: "RichText", props: { body: text("Two.") } }] } },
      { id: "fraglabgrid", type: "Grid", props: { columns: 2 }, slots: { cells: [{ id: "fraglabcell", type: "ProductCard", props: { product: "prod-cap" } }] } },
    ],
  });
  // For the outline's tests alone (OUTLINE-1 to OUTLINE-4), last for the same reason.
  await put("landingPage", "page-outline-lab", {
    title: "Outline lab",
    path: "/outline-lab",
    blocks: [
      { id: "outlinefull", type: "Section", props: { heading: "Full" }, slots: { children: [{ id: "outlinetext", type: "RichText", props: { body: text("Inside.") } }] } },
      { id: "outlineempty", type: "Section", props: { heading: "Empty" }, slots: { children: [] } },
      { id: "outlinestats", type: "StatList", props: {}, slots: { stats: [{ id: "outlinestat", type: "Stat", props: { label: "Kept", value: "1" } }] } },
      { id: "outlinebutton", type: "Button", props: { label: "Loose", to: { type: "internal", ref: "page-about" } } },
    ],
  });
}
