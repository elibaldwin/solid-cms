/// <reference types="@solidjs/vite-plugin/virtual-modules" />
import blocksCss from "@cms/blocks/styles.css?inline";
import { config, islands, pageApp, PageView, site } from "@cms/host/app";
import { createRenderer } from "@cms/host/render";
import manifest from "virtual:solid-manifest";
import { fonts, siteCss } from "./design/css";

export const render = createRenderer({
  config,
  islands,
  manifest,
  site,
  App: pageApp(config, PageView),
  baseCss: blocksCss + siteCss(),
  preload: fonts(),
});
