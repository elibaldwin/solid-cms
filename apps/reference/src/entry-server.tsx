/// <reference types="@solidjs/vite-plugin/virtual-modules" />
import blocksCss from "@cms/blocks/styles.css?inline";
import { createRenderer } from "@cms/host/render";
import { seoMeta } from "@cms/seo";
import manifest from "virtual:solid-manifest";
import config from "../cms.config";
import App, { footerBlocks } from "./App";
import { islands } from "./islands";
import { site } from "./server/cms";

export const render = createRenderer({
  config,
  islands,
  manifest,
  site,
  globals: {
    // The footer is a fragment: its blocks come back with the page, in `fragments`.
    settings: { type: "siteSettings", select: { siteName: true, tagline: true, footerText: true, footer: { name: true } } },
    nav: { type: "menu", where: { name: "main" }, select: { items: true } },
  },
  App,
  // The footer is a fragment drawn by the layout: its styles and islands are the page's too.
  blocks: (result) => [...(result.page?.blocks ?? []), ...footerBlocks(result)],
  baseCss: blocksCss,
  // The site has a light and a dark value for its color tokens, and follows the visitor's system setting.
  schemes: "light dark",
  meta: seoMeta({ siteName: "Solid Goods", type: (result) => (result.page?.type === "blogPage" ? "article" : "website") }),
});
