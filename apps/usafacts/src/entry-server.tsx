/// <reference types="@solidjs/vite-plugin/virtual-modules" />
import blocksCss from "@cms/blocks/styles.css?inline";
import { createRenderer } from "@cms/host/render";
import manifest from "virtual:solid-manifest";
import config from "../cms.config";
import App from "./App";
import { islands } from "./islands";
import { placeholderCss } from "./placeholder";
import { site } from "./server/cms";
import { getPage } from "./server/pages";

export const render = createRenderer({
  config,
  islands,
  manifest,
  site,
  getPage,
  App,
  baseCss: `${blocksCss}${placeholderCss}body{margin:0 auto;max-width:72rem;padding:2rem 1rem;font-family:system-ui,sans-serif}`,
});
