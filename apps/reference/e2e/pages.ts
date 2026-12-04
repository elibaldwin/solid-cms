/** The seeded reference pages and the interactive components each one uses. */
export const pages = [
  { path: "/", id: "page-home", name: "home", interactive: ["Accordion", "Newsletter"] },
  { path: "/about", id: "page-about", name: "about", interactive: [] },
  { path: "/shop", id: "page-shop", name: "shop", interactive: ["ProductCarousel"] },
  { path: "/tabs", id: "page-tabs", name: "tabs", interactive: ["Tabs", "Disclosure"] },
  { path: "/blog/hello", id: "page-blog-hello", name: "blog", interactive: [] },
  { path: "/products/mug", id: "page-product-mug", name: "product", interactive: [] },
  { path: "/journal", id: "page-journal", name: "journal", interactive: [] },
  { path: "/starter", id: "page-starter", name: "starter", interactive: [] },
  // A fragment placed twice, with a fragment and an island inside it.
  { path: "/fragments", id: "page-fragments", name: "fragments", interactive: ["Disclosure"] },
] as const;

/** What every page depends on besides its own content: the header's menu and the pages it links to, and the footer, which is a fragment. */
/** The entries a page's tags name, an entry's views counted as the entry; not its lists' or its globals' tags. */
export const entriesOf = (tags: readonly string[]) => [...new Set(tags.filter((tag) => !/^[lga]:/.test(tag)).map((tag) => tag.split("~")[0]!))].sort();
/** Every page reads the site's settings and the menu as globals: any change to an entry of those types purges it. */
export const globalTags = ["g:menu", "g:siteSettings"];

export const headerDeps = ["frag-footer", "menu-main", "page-about", "page-blog-hello", "page-product-mug", "page-shop", "page-tabs"];

export const components = [
  "Hero", "RichText", "ProductCard", "Stat", "StatList", "Section", "Grid", "Image", "Button", "LatestPosts", "ProductList", "PullQuote", "SiteMenu", "Figure", "RawHtml", "Download", "DataSummary",
  // From @cms/blocks.
  "Box", "Stack", "Columns", "Spacer", "Divider", "Heading", "Text", "Video", "Embed", "Form",
  "Accordion", "ProductCarousel", "Tabs", "Newsletter", "Disclosure", "Spotlight", "PostTeaser",
] as const;
