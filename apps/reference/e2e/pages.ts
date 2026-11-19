/** The seeded reference pages and the interactive components each one uses. */
export const pages = [
  { path: "/", id: "page-home", name: "home", interactive: ["Accordion", "Newsletter"] },
  { path: "/about", id: "page-about", name: "about", interactive: [] },
  { path: "/shop", id: "page-shop", name: "shop", interactive: ["ProductCarousel"] },
  { path: "/tabs", id: "page-tabs", name: "tabs", interactive: ["Tabs", "Disclosure"] },
  { path: "/blog/hello", id: "page-blog-hello", name: "blog", interactive: [] },
  { path: "/products/mug", id: "page-product-mug", name: "product", interactive: [] },
  { path: "/journal", id: "page-journal", name: "journal", interactive: [] },
] as const;

export const components = [
  "Hero", "RichText", "ProductCard", "Stat", "StatList", "Section", "Grid", "Image", "Button", "LatestPosts", "ProductList", "PullQuote",
  "Accordion", "ProductCarousel", "Tabs", "Newsletter", "Disclosure",
] as const;
