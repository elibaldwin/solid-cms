/// <reference types="@solidjs/vite-plugin/virtual-modules" />
import blocksCss from "@cms/blocks/styles.css?inline";
import { config, islands, PageView, site } from "@cms/host/app";
import { createRenderer } from "@cms/host/render";
import { setBlockMarks } from "@cms/solid";
import manifest from "virtual:solid-manifest";
import App, { layoutBlocks } from "./App";
import { fonts, siteCss } from "./design/css";
import { finishPage } from "./finish";
import { pageHead, SITE_ICONS } from "./head";
import { pageVideoBannerBlocks } from "./components/basic/videoBanner";

// FID-1: the fidelity tool's server marks each block and each part of the shell; readers' servers don't. It loads every
// component first: a component's first render before its code has loaded comes out in a form the mark can't be put on.
if (process.env.CMS_FIDELITY_MARKS === "1") {
  setBlockMarks(true);
  await Promise.all([...config.components.values()].map((def) => (def.impl as { preload?: () => Promise<unknown> } | undefined)?.preload?.()));
}

export const render = createRenderer({
  config,
  islands,
  manifest,
  site,
  App,
  PageView,
  // The header and footer are regions the layout draws: their styles and islands are the page's too.
  // A basic page's video banner is drawn from its fields, as an island (TOP-1).
  blocks: (result) => [...layoutBlocks(result, "header"), ...pageVideoBannerBlocks(result.page), ...(result.page?.blocks ?? []), ...layoutBlocks(result, "footer")],
  // In development the stylesheet is imported afresh for each request, so a CSS edit shows on the next one.
  baseCss: import.meta.env.DEV ? async () => blocksCss + (await import("./design/css")).siteCss() : blocksCss + siteCss(),
  preload: fonts(),
  finishHtml: finishPage,
  meta: pageHead,
  icon: SITE_ICONS,
  // LOAD-6: the preview is drawn in the browser, so its live charts take the key from here, as a page's take it from its markup.
  previewValues: () => ({ "flourish-key": process.env.FLOURISH_API_KEY || undefined }),
});
