import { defineConfig, f, page } from "@cms/core";
import { component } from "@cms/solid";
import { lazy } from "solid-js";

const hero = component(
  lazy(() => import("./src/components/Hero")),
  { name: "Hero", mode: "static", props: { title: f.text({ required: true }), subtitle: f.text() } },
);
const richText = component(
  lazy(() => import("./src/components/RichText")),
  { name: "RichText", mode: "static", props: { body: f.richText({ required: true }) } },
);
const productCard = component(
  lazy(() => import("./src/components/ProductCard")),
  { name: "ProductCard", mode: "static", props: { name: f.text({ required: true }), price: f.number({ required: true }) } },
);
const stat = component(
  lazy(() => import("./src/components/Stat")),
  { name: "Stat", mode: "static", props: { label: f.text({ required: true }), value: f.text({ required: true }) } },
);
const statList = component(
  lazy(() => import("./src/components/StatList")),
  { name: "StatList", mode: "static", props: {}, slots: { stats: { allow: ["Stat"], min: 1 } } },
);
const section = component(
  lazy(() => import("./src/components/Section")),
  { name: "Section", mode: "static", props: { heading: f.text() }, slots: { children: {} } },
);
const grid = component(
  lazy(() => import("./src/components/Grid")),
  { name: "Grid", mode: "static", props: { columns: f.number({ default: 3 }) }, slots: { cells: { allow: ["ProductCard"], max: 12 } } },
);
const accordion = component(
  lazy(() => import("./src/components/Accordion")),
  {
    name: "Accordion",
    mode: "interactive",
    props: { items: f.array(f.object({ title: f.text({ required: true }), body: f.text({ required: true }) }), { default: [] }) },
  },
);
const productCarousel = component(
  lazy(() => import("./src/components/ProductCarousel")),
  { name: "ProductCarousel", mode: "interactive", props: { products: f.array(f.text({ required: true }), { default: [] }) } },
);
const tabs = component(
  lazy(() => import("./src/components/Tabs")),
  {
    name: "Tabs",
    mode: "interactive",
    props: { labels: f.array(f.text({ required: true }), { default: [] }) },
    slots: { panels: { allow: ["RichText", "ProductCard", "Section"] } },
  },
);
const newsletter = component(
  lazy(() => import("./src/components/Newsletter")),
  { name: "Newsletter", mode: "interactive", props: { heading: f.text({ default: "Stay in the loop" }) } },
);
const disclosure = component(
  lazy(() => import("./src/components/Disclosure")),
  { name: "Disclosure", mode: "interactive", props: { summary: f.text({ required: true }), details: f.text({ required: true }) } },
);

const all = [hero, richText, productCard, stat, statList, section, grid, accordion, productCarousel, tabs, newsletter, disclosure];

export default defineConfig({
  components: all,
  pages: [page("landingPage", { route: "/*path", fields: { title: f.text({ required: true }) }, allow: all })],
});
