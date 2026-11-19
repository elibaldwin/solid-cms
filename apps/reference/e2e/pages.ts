/** The seeded reference pages and the interactive components each one uses. */
export const pages = [
  { path: "/", name: "home", interactive: ["Accordion", "Newsletter"] },
  { path: "/about", name: "about", interactive: [] },
  { path: "/shop", name: "shop", interactive: ["ProductCarousel"] },
  { path: "/tabs", name: "tabs", interactive: ["Tabs", "Disclosure"] },
] as const;

export const components = [
  "Hero", "RichText", "ProductCard", "Stat", "StatList", "Section", "Grid",
  "Accordion", "ProductCarousel", "Tabs", "Newsletter", "Disclosure",
] as const;
