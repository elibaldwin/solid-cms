/// <reference types="@solidjs/vite-plugin/virtual-modules" />
import blocksCss from "@cms/blocks/styles.css?inline";
import { config, islands, PageView, site } from "@cms/host/app";
import { createRenderer } from "@cms/host/render";
import manifest from "virtual:solid-manifest";
import App, { layoutBlocks } from "./App";
import { fonts, siteCss } from "./design/css";

export const render = createRenderer({
  config,
  islands,
  manifest,
  site,
  App,
  PageView,
  // The header and footer are regions the layout draws: their styles and islands are the page's too.
  blocks: (result) => [...layoutBlocks(result, "header"), ...(result.page?.blocks ?? []), ...layoutBlocks(result, "footer")],
  baseCss: blocksCss + siteCss(),
  preload: fonts(),
});
