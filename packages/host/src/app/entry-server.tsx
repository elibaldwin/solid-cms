/// <reference types="@solidjs/vite-plugin/virtual-modules" />
// The server entry of an app without its own: its PageView around the blocks, with the starter blocks' styles.
import blocksCss from "@cms/blocks/styles.css?inline";
import manifest from "virtual:solid-manifest";
import { createRenderer } from "../render";
import { config, islands, pageApp, PageView, site } from "./index";

export const render = createRenderer({ config, islands, manifest, site, App: pageApp(config, PageView), PageView, baseCss: blocksCss });
