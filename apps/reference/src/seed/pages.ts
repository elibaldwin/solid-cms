import type { Block, PageDoc, RichTextDoc } from "@cms/core";

const text = (...paragraphs: string[]): RichTextDoc => ({
  type: "doc",
  content: paragraphs.map((paragraph) => ({ type: "paragraph", content: [{ type: "text", text: paragraph }] })),
});

let next = 0;
const block = (type: string, props: Block["props"] = {}, slots?: Block["slots"]): Block => ({
  id: `b${(next++).toString(36)}`,
  type,
  props,
  ...(slots ? { slots } : {}),
});

export const pages: PageDoc[] = [
  {
    id: "p-home",
    type: "landingPage",
    path: "/",
    title: "Home",
    blocks: [
      block("Hero", { title: "A code-first visual CMS", subtitle: "Structure in code, content in Postgres." }),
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
          block("Accordion", {
            items: [
              { title: "Is it fast?", body: "Only interactive blocks hydrate." },
              { title: "Is it typed?", body: "Schemas are TypeScript." },
            ],
          }),
        ],
      }),
      block("Newsletter", {}),
    ],
  },
  {
    id: "p-about",
    type: "landingPage",
    path: "/about",
    title: "About",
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
  },
  {
    id: "p-shop",
    type: "landingPage",
    path: "/shop",
    title: "Shop",
    blocks: [
      block("Hero", { title: "Shop" }),
      block("Grid", {}, {
        cells: [
          block("ProductCard", { name: "Mug", price: 12 }),
          block("ProductCard", { name: "Tote", price: 18.5 }),
          block("ProductCard", { name: "Cap", price: 22 }),
        ],
      }),
      block("ProductCarousel", { products: ["Mug", "Tote", "Cap"] }),
    ],
  },
  {
    id: "p-tabs",
    type: "landingPage",
    path: "/tabs",
    title: "Tabs",
    blocks: [
      block("Tabs", { labels: ["Story", "Product", "Nested"] }, {
        panels: [
          block("RichText", { body: text("Static content inside an interactive block.") }),
          block("ProductCard", { name: "Mug", price: 12 }),
          block("Section", { heading: "Nested" }, { children: [block("Disclosure", { summary: "Inner island", details: "Hydrated on its own." })] }),
        ],
      }),
      block("Disclosure", { summary: "More", details: "Revealed between its siblings." }),
      block("RichText", { body: text("A static block after the disclosure.") }),
    ],
  },
];
