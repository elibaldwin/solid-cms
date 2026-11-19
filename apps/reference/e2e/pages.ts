/** The seeded reference pages and the interactive components each one uses. */
export const pages = [
  { path: "/", name: "home", interactive: ["Accordion", "Newsletter"] },
  { path: "/about", name: "about", interactive: [] },
  { path: "/shop", name: "shop", interactive: ["ProductCarousel"] },
  { path: "/tabs", name: "tabs", interactive: ["Tabs", "Disclosure"] },
  { path: "/blog/hello", name: "blog", interactive: [] },
  { path: "/products/mug", name: "product", interactive: [] },
] as const;

export const components = [
  "Hero", "RichText", "ProductCard", "Stat", "StatList", "Section", "Grid", "Image", "Button",
  "Accordion", "ProductCarousel", "Tabs", "Newsletter", "Disclosure",
] as const;
