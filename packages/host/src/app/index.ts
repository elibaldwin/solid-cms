// oxlint-disable-next-line typescript/triple-slash-reference -- an ambient module declaration, which an import can't bring in
/// <reference path="./virtual.d.ts" />
// What the cmsHost() preset reads from the app (`virtual:cms-app`): its config, its site, its page view and its islands.
export { config, islands, PageView, site } from "virtual:cms-app";
export { pageApp } from "./PageApp";
