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
] as const;

/** What every page depends on besides its own content: the header's menu and the pages it links to. */
export const headerDeps = ["menu-main", "page-about", "page-blog-hello", "page-product-mug", "page-shop", "page-tabs"];

export const components = [
  "Hero", "RichText", "ProductCard", "Stat", "StatList", "Section", "Grid", "Image", "Button", "LatestPosts", "ProductList", "PullQuote", "SiteMenu",
  // From @cms/blocks.
  "Box", "Stack", "Columns", "Spacer", "Divider", "Heading", "Text", "Video", "Embed", "Form",
  "Accordion", "ProductCarousel", "Tabs", "Newsletter", "Disclosure",
] as const;
