import { rawHtmlBlock, starterBlocks } from "@cms/blocks";
import { codePage, defineConfig, f, fragmentType, menuType, page, type, type AccessRule } from "@cms/core";
import { component, deferred } from "@cms/solid";
import { tokens } from "./src/design/tokens";
import { islands } from "./src/islands";
import { seo } from "@cms/seo";
import { swatchInput } from "./src/plugins/swatch";
import { Package } from "@cms/ui/icons";

// The side navigation lists the shop's types and the writing's under their own headings (GROUP-1).
const category = type("category", { name: f.text({ required: true }), slug: f.text({ required: true }) }, { group: "Shop" });
const product = type("product", {
  name: f.text({ required: true }),
  slug: f.text({ required: true }),
  price: f.number({ required: true, group: "Selling" }),
  description: f.text(),
  image: f.asset({ accept: "image/*" }),
  category: f.ref(category, { select: { name: true, slug: true }, group: "Selling" }),
  // Related products make sense once a product has a category to be related through.
  related: f.refs("product", { select: { name: true, slug: true }, group: "Selling", showIf: { field: "category", set: true } }),
}, { icon: Package, group: "Shop" });
// An author's handle is their address on the site, given once (LOCK-1); their count of posts is the site's to keep (LOCK-2).
const author = type(
  "author",
  { name: f.text({ required: true }), bio: f.multiline(), handle: f.text({ once: true, unique: true, help: "The end of the author's address, as in /authors/ada." }), posts: f.number({ system: true }) },
  { group: "Writing" },
);
// When something starts, the day it is for, a spacing from the tokens, and data of any shape: an input of each kind (MODEL-3, EDIT-5).
const notice = type("notice", { title: f.text({ required: true }), startsAt: f.datetime(), on: f.date(), gap: f.token("spacing"), data: f.json() });
const blogPost = type("blogPost", {
  title: f.text({ required: true }),
  slug: f.text({ required: true }),
  body: f.richText({ required: true, embeds: ["PullQuote", "ProductCard"] }),
  author: f.ref(author, { select: { name: true } }),
  tags: f.array(f.text({ required: true })),
  publishedOn: f.date(),
}, { group: "Writing" });
// The site's menus are content: the header's, and any a page shows in a block.
const menu = menuType();
// Reusable block trees. The site's footer is one, pointed at from the settings and edited like any other.
const fragment = fragmentType();
const siteSettings = type(
  "siteSettings",
  { siteName: f.text({ required: true }), tagline: f.text(), footerText: f.text(), footer: f.ref(fragment, { label: "Footer", select: { name: true } }) },
  { singleton: true },
);

const hero = component(
  deferred(() => import("./src/components/Hero")),
  { name: "Hero", mode: "static", group: "Content", props: { title: f.text({ required: true }), subtitle: f.text(), accent: f.token("color") } },
);
const richText = component(
  deferred(() => import("./src/components/RichText")),
  {
    name: "RichText",
    mode: "static",
    group: "Content",
    // Every heading level, and colors, highlights and sizes from the site's tokens (RT-1).
    props: { body: f.richText({ required: true, embeds: ["PullQuote", "ProductCard"], headings: [1, 2, 3, 4, 5, 6], colors: "color", highlights: "highlight", sizes: "text", tables: true, indent: true }) },
    // Running text: no layout or background of its own to set.
    styleSections: ["size", "spacing", "typography", "border", "effects", "visibility", "custom"],
  },
);
const productCard = component(
  deferred(() => import("./src/components/ProductCard")),
  {
    name: "ProductCard",
    mode: "static",
    group: "Commerce",
    props: {
      // Names the card its picker may draw candidates as; the picker shows its table for now (CHOOSE-3).
      product: f.ref(product, { required: true, select: { name: true, price: true, image: true, category: { name: true } }, preview: { component: "ProductCard", prop: "product" } }),
      showPrice: f.boolean({ default: true }),
    },
  },
);
const stat = component(
  deferred(() => import("./src/components/Stat")),
  { name: "Stat", mode: "static", group: "Content", props: { label: f.text({ required: true }), value: f.text({ required: true }) } },
);
const statList = component(
  deferred(() => import("./src/components/StatList")),
  { name: "StatList", mode: "static", group: "Layout", props: {}, slots: { stats: { allow: ["Stat"], min: 1 } } },
);
const section = component(
  deferred(() => import("./src/components/Section")),
  { name: "Section", mode: "static", group: "Layout", props: { heading: f.text() }, elements: ["section", "article", "div"], slots: { children: {} } },
);
const grid = component(
  deferred(() => import("./src/components/Grid")),
  { name: "Grid", mode: "static", group: "Layout", props: { columns: f.number({ default: 3 }) }, slots: { cells: { allow: ["ProductCard"], max: 12 } } },
);
const accordion = component(
  islands.Accordion,
  {
    name: "Accordion",
    mode: "interactive",
    group: "Interactive",
    props: { items: f.array(f.object({ title: f.text({ required: true }), body: f.text({ required: true }) }), { default: [] }) },
  },
);
const productCarousel = component(
  islands.ProductCarousel,
  {
    name: "ProductCarousel",
    mode: "interactive",
    group: "Commerce",
    props: { products: f.refs(product, { default: [], min: 1, select: { name: true, price: true } }) },
  },
);
const tabs = component(
  islands.Tabs,
  {
    name: "Tabs",
    mode: "interactive",
    group: "Layout",
    props: { labels: f.array(f.text({ required: true }), { default: [] }) },
    slots: { panels: { allow: ["RichText", "ProductCard", "Section"] } },
  },
);
const newsletter = component(
  islands.Newsletter,
  { name: "Newsletter", mode: "interactive", group: "Interactive", props: { heading: f.text({ default: "Stay in the loop" }) } },
);
const disclosure = component(
  islands.Disclosure,
  { name: "Disclosure", mode: "interactive", group: "Interactive", props: { summary: f.text({ required: true }), details: f.text({ required: true }) } },
);

const image = component(
  deferred(() => import("./src/components/Image")),
  { name: "Image", mode: "static", group: "Content", props: { image: f.asset({ required: true, accept: "image/*" }), ratio: f.select(["original", "16:9", "4:3", "1:1"], { label: "Shape", default: "original" }) } },
);
// An image from the library or from another host (MEDIA-1), and a color from the tokens or of its own (FIELD-1).
const figure = component(
  deferred(() => import("./src/components/Figure")),
  { name: "Figure", mode: "static", group: "Content", props: { image: f.image(), caption: f.text(), rule: f.color("color", { label: "Rule color" }), kinds: f.multiSelect(["Chart", "Photo", "Map"], { label: "Kind" }) } },
);
const button = component(
  deferred(() => import("./src/components/Button")),
  {
    name: "Button",
    mode: "static",
    group: "Content",
    props: { label: f.text({ required: true }), to: f.link({ required: true }) },
    // Looks the design system made, offered before free styling. A block's own styles apply over them.
    variants: {
      primary: { styles: { "": { display: { raw: "inline-block" }, padding: { token: "spacing.2" }, "background-color": { token: "color.brand" }, color: { token: "color.surface" }, "border-radius": { token: "radius.sm" }, "text-decoration-line": { raw: "none" } } } },
      secondary: { styles: { "": { display: { raw: "inline-block" }, padding: { token: "spacing.2" }, "border-style": { raw: "solid" }, "border-width": { raw: "1px" }, "border-color": { token: "color.brand" }, color: { token: "color.brand" }, "border-radius": { token: "radius.sm" }, "text-decoration-line": { raw: "none" } } } },
      ghost: { styles: { "": { color: { token: "color.brand" } }, ":hover": { "text-decoration-line": { raw: "underline" } } } },
    },
  },
);

// Data given as JSON (WIDE-2): a block whose one field can hold thousands of values.
const dataSummary = component(
  deferred(() => import("./src/components/DataSummary")),
  { name: "DataSummary", label: "Data summary", mode: "static", group: "Content", props: { data: f.json({ label: "Data" }) } },
);

// A block that fails when the server draws it (FAIL-1): its page is never kept nor answered as found.
const failing = component(deferred(() => import("./src/components/Failing")), { name: "Failing", label: "Fails on the server", mode: "static", group: "Content", offer: false, props: {} });

// A block that takes its time when the server draws it (ADMIT-1): its page holds one of the turns to be drawn.
const slow = component(deferred(() => import("./src/components/Slow")), { name: "Slow", label: "Slow to draw", mode: "static", group: "Content", offer: false, props: { ms: f.number({ label: "Wait, in ms", default: 1000 }) } });

// A list that is a query, not a set of picked entries: the newest posts, optionally by one author, a page at a time.
const latestPosts = component(
  deferred(() => import("./src/components/LatestPosts")),
  {
    name: "LatestPosts",
    mode: "static",
    group: "Content",
    props: {
      heading: f.text({ default: "Latest posts" }),
      author: f.ref(author, { label: "Only by", select: { name: true } }),
      count: f.number({ label: "Posts per page", default: 3 }),
      // Each post's first paragraph, from its rich text: a value a query's rows carry wrapped with its references.
      excerpts: f.boolean({ label: "Show excerpts", default: false }),
      posts: f.query(blogPost, {
        select: { title: true, slug: true, publishedOn: true, body: true, author: { name: true } },
        where: { author: { prop: "author" } },
        orderBy: { publishedOn: "desc" },
        limit: { prop: "count", default: 3, max: 24 },
        page: { url: "page" },
      }),
    },
  },
);

const siteMenu = component(
  deferred(() => import("./src/components/SiteMenu")),
  { name: "SiteMenu", label: "Menu", mode: "static", group: "Content", props: { menu: f.ref(menu, { required: true, select: { name: true, items: true } }) } },
);
const pullQuote = component(
  deferred(() => import("./src/components/PullQuote")),
  { name: "PullQuote", mode: "static", group: "Content", props: { quote: f.text({ required: true }), by: f.text({ label: "Said by" }) } },
);

// Every product of a category, by name. No paging, so nothing in the URL changes it.
const productList = component(
  deferred(() => import("./src/components/ProductList")),
  {
    name: "ProductList",
    mode: "static",
    group: "Commerce",
    props: {
      heading: f.text(),
      category: f.ref(category, { select: { name: true } }),
      products: f.query(product, { select: { name: true, price: true }, where: { category: { prop: "category" } }, orderBy: { name: "asc" }, limit: 24 }),
    },
  },
);

// Markup that can't be modelled (FIELD-4): shown as its source in the editor, and never written into this site's pages.
// The field editors made general (INPUT-1 to INPUT-7), each declared in the schema.
const spotlight = component(deferred(() => import("./src/components/Spotlight")), {
  name: "Spotlight",
  mode: "static",
  group: "Content",
  props: {
    title: f.text({ required: true }),
    theme: f.select(["green", "blue"], { labels: { green: "Green", blue: "Blue" }, default: "blue" }),
    // From one folder, narrowed to the theme's color by the file's name; green takes "olive" too (INPUT-3, INPUT-4).
    icon: f.image({ folder: "Feature icons", narrow: { field: "theme", words: { green: ["green", "olive"] } } }),
    // Tidied when entered (INPUT-7).
    link: f.text({ address: true }),
    // One choice among the categories, which stores the category and copies its slug beside it (INPUT-6).
    shelf: f.object({ slug: f.text(), category: f.ref(category, { select: { name: true } }) }, { pick: { ref: "category", copy: { slug: "slug" } } }),
  },
});
const postTeaser = component(deferred(() => import("./src/components/PostTeaser")), {
  name: "PostTeaser",
  label: "Post teaser",
  mode: "static",
  group: "Content",
  props: {
    post: f.ref(blogPost, { required: true, select: { title: true, slug: true }, preview: { component: "PostTeaser", prop: "post" } }),
    // Chosen from the post's own tags (INPUT-1).
    tags: f.multiSelectFrom({ refs: ["post"], field: "tags" }, { label: "Tags to show" }),
  },
});
const rawHtml = rawHtmlBlock({ allowRawHtml: false });
const download = component(deferred(() => import("./src/components/Download")), {
  name: "Download",
  mode: "static",
  group: "Content",
  props: { file: f.file({ accept: "application/pdf,text/csv,image/svg+xml" }), label: f.text() },
});
const all = [hero, richText, productCard, stat, statList, section, grid, accordion, productCarousel, tabs, newsletter, disclosure, image, button, latestPosts, productList, pullQuote, siteMenu, figure, rawHtml, download, spotlight, postTeaser, dataSummary, failing, slow];
// The generic building blocks, beside the site's own. The ones whose names this site already uses are left out.
const starter = starterBlocks();
const generic = [starter.Box, starter.Stack, starter.Columns, starter.Spacer, starter.Divider, starter.Heading, starter.Text, starter.Video, starter.Embed, starter.Form];
const title = f.text({ required: true });

// Anyone signed in may edit. Only an admin may publish or unpublish.
// Pages that are only code (ROUTE-5): nothing in them is edited, so they have no entry and aren't in the editor.
const postSummary = { title: true, slug: true, publishedOn: true, author: { name: true } } as const;
const archive = codePage("archive", {
  label: "Archive",
  address: "/archive",
  queries: { posts: f.query(blogPost, { select: postSummary, orderBy: { publishedOn: "desc" }, limit: 20, page: { url: "page" } }) },
  head: () => ({ title: "Archive", description: "Every post in the journal, newest first." }),
});
// The notices titled as a board, which may be a few seconds stale (FRESH-2): no notice published purges it.
const noticeBoard = codePage("noticeBoard", {
  label: "Notice board",
  address: "/notices/:board",
  queries: { notices: f.query(notice, { select: { title: true }, where: { title: { page: "board" } }, orderBy: { title: "asc" }, limit: 20, tolerance: "6s" }) },
  head: ({ fields }) => ({ title: `Notices: ${String(fields.board)}`, noindex: true }),
});
// Two page islands sharing a value the page holds once, one over static children (ISLAND-1, ISLAND-2).
const islandLab = codePage("islandLab", {
  label: "Island lab",
  address: "/island-lab",
  head: () => ({ title: "Island lab", noindex: true }),
});
// An author's page is there for each author with a handle, and for no one else.
const authorPage = codePage("authorPage", {
  label: "Author",
  address: "/authors/:handle",
  queries: {
    author: f.query(author, { select: { name: true, bio: true }, where: { handle: { page: "handle" } }, limit: 1 }),
    posts: f.query(blogPost, { select: postSummary, where: { "author.handle": { page: "handle" } }, orderBy: { publishedOn: "desc" }, limit: 20 }),
  },
  found: "author",
  head: ({ queries }) => {
    const found = (queries.author as { items: { name: string; bio?: string }[] }).items[0];
    return { title: found?.name ?? "Author", description: found?.bio };
  },
});

const signedIn: AccessRule = ({ user }) => user !== null;
const admin: AccessRule = ({ user }) => user?.role === "admin";

export default defineConfig({
  tokens,
  // The editor in this host's colors, with its own mark and name.
  editor: {
    // The Insert panel's groups in this order, the writing blocks first; the shop's own start folded (INSERT-1, INSERT-4).
    insert: [{ name: "Content", components: ["Heading", "Text", "RichText"] }, { name: "Layout" }, { name: "Interactive" }, { name: "Commerce", folded: true }],
    typeGroups: ["Writing", "Shop"],
    // Deleting more than three at once asks for the count to be typed (BULK-2), so the demo shows it with few entries.
    bulkDeleteConfirmAbove: 3,
    theme: {
      productName: "Solid Goods",
      logo: "/demo/logo.svg",
      accent: { light: "#1f6f78", dark: "#4fb3bd" },
    },
    // One preview size of the host's own, after Desktop, Tablet and Mobile.
    viewports: [{ name: "Small phone", width: 360, height: 740 }],
    // The site also switches scheme on this attribute, so the editor's preview can set it in any browser.
    colorScheme: { attribute: "data-theme" },
  },
  plugins: [seo(), swatchInput()],
  access: { "*": { create: signedIn, update: signedIn, publish: admin } },
  // Pasted text colors near the body text are residue (RT-3).
  richText: { bodyColor: "#111827", highlightThemes: { DEFAULT: "highlight.yellow", MINT: "highlight.mint" } },
  // Images by address only from these hosts (MEDIA-3).
  remoteHosts: ["localhost", "127.0.0.1", "*.example.org"],
  // An address on the shop's own hosts is kept as its path (INPUT-7).
  site: { hosts: ["solidgoods.example", "www.solidgoods.example"] },
  // Editors style with the design tokens only. Raw values, and so custom CSS, are for admins.
  styleRules: ({ user }) => (user?.role === "admin" ? undefined : { raw: false }),
  types: [category, product, author, notice, blogPost, menu, fragment, siteSettings],
  codePages: [archive, authorPage, noticeBoard, islandLab],
  components: [...all, ...generic],
  pages: [
    page("landingPage", {
      route: "/*path",
      fields: { title },
      allow: [...all, ...generic],
      // Starting points for a new page, beside a blank one. A page made from one is then its own.
      templates: [
        {
          name: "campaign",
          label: "Campaign",
          description: "A headline, a few words and a sign-up.",
          blocks: [
            { type: "Hero", props: { title: "A new campaign", subtitle: "Say what it is in a line." } },
            {
              type: "Section",
              props: { heading: "Why now" },
              slots: { children: [{ type: "RichText", props: { body: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Tell the story here." }] }] } } }] },
            },
            { type: "Newsletter", props: {} },
          ],
        },
      ],
    }),
    page("blogPage", {
      route: "/blog/:slug",
      fields: {
        title,
        post: f.ref(blogPost, { required: true, select: { title: true, body: true, tags: true, author: { name: true } } }),
      },
      allow: [richText, image, button],
    }),
    page("productPage", {
      route: "/products/:slug",
      fields: {
        title,
        // The shopping feed's id for the listing, which the feed keys its offers by: given once, so each page keeps its own (LOCK-3).
        feedId: f.text({ label: "Feed ID", once: true, help: "The shopping feed's id for this listing." }),
        product: f.ref(product, {
          required: true,
          select: { name: true, price: true, description: true, image: true, category: { name: true }, related: true },
        }),
      },
      // Every page that lists the same product, the page itself among them: links between them when there are several.
      // A tier, so the never-stale run (DEPS-3) covers a list keyed by its tiers.
      queries: { listings: f.query("productPage", { select: { title: true, path: true }, tiers: [{ product: { page: "product" } }], orderBy: { path: "asc" }, limit: 20 }) },
      allow: [richText, section, grid, productCard, button],
    }),
  ],
});
