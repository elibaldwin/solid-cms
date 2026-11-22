/// <reference types="@solidjs/vite-plugin/virtual-modules" />
import blocksCss from "@cms/blocks/styles.css?inline";
import { config, islands, PageView, site } from "@cms/host/app";
import { createRenderer } from "@cms/host/render";
import manifest from "virtual:solid-manifest";
import App, { layoutBlocks } from "./App";
import { placeholderCss } from "./placeholder";

export const render = createRenderer({
  config,
  islands,
  manifest,
  site,
  App,
  PageView,
  // The header and footer are regions the layout draws: their styles and islands are the page's too.
  blocks: (result) => [...layoutBlocks(result, "header"), ...(result.page?.blocks ?? []), ...layoutBlocks(result, "footer")],
  baseCss: `${blocksCss}${placeholderCss}body{margin:0 auto;max-width:72rem;padding:2rem 1rem;font-family:system-ui,sans-serif}`,
});
