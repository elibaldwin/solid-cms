/// <reference types="@solidjs/vite-plugin/virtual-modules" />
import blocksCss from "@cms/blocks/styles.css?inline";
import { config, islands, pageApp, PageView, site } from "@cms/host/app";
import { createRenderer } from "@cms/host/render";
import manifest from "virtual:solid-manifest";

export const render = createRenderer({
  config,
  islands,
  manifest,
  site,
  App: pageApp(config, PageView),
  baseCss: `${blocksCss}body{margin:0 auto;max-width:44rem;padding:2rem 1rem;font-family:system-ui,sans-serif;color:var(--color-ink);background:var(--color-paper)}`,
});
