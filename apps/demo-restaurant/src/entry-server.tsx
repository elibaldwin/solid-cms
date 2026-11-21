/// <reference types="@solidjs/vite-plugin/virtual-modules" />
import blocksCss from "@cms/blocks/styles.css?inline";
import { createRenderer } from "@cms/host/render";
import { seoMeta } from "@cms/seo";
import manifest from "virtual:solid-manifest";
import config from "../cms.config";
import App, { layoutBlocks } from "./App";
import { siteCss, fonts } from "./design/css";
import { islands } from "./islands";
import PageView from "./PageView";
import { site } from "./server/cms";

export const render = createRenderer({
  config,
  islands,
  manifest,
  site,
  globals: { settings: { type: "siteSettings", select: { siteName: true } } },
  App,
  PageView,
  // The header and footer are regions the layout draws: their styles and islands are the page's too.
  blocks: (result) => [...layoutBlocks(result, "header"), ...(result.page?.blocks ?? []), ...layoutBlocks(result, "footer")],
  baseCss: blocksCss + siteCss,
  schemes: "light dark",
  // The header's scheme switch (SITE-4).
  rememberScheme: true,
  viewTransitions: true,
  preload: fonts,
  icon: "/brand/mark.svg",
  meta: seoMeta({
    siteName: "Saltgrass Kitchen",
    fallback: (result) => ({
      title: result.page ? (result.page.path === "/" ? "Saltgrass Kitchen" : `${String(result.page.fields.title)} · Saltgrass Kitchen`) : "Not found · Saltgrass Kitchen",
      description: [result.page?.fields.tagline, result.page?.fields.intro, result.page?.fields.summary].find((text): text is string => typeof text === "string") ?? "Three kitchens on the Calder Coast: seafood from the day boats, bread from the Mill, and a shack on the dunes.",
    }),
  }),
});
