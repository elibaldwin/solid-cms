// The site's schema, kept by hand. It began as the import of the Builder export of 2026-11-20T06:48:35.436276+00:00.
// A change to it needs a migration ("cms migrate:generate"). mapping.json, beside it, is how "cms import builder load"
// puts Builder's content into it.
export { builtInBlocks, componentNames, components, imported } from "./components";
export { codePages, pages } from "./pages";
export { colorAliases, headings, highlightThemes, remoteHosts, tokenAliases, tokens } from "./tokens";
export { types } from "./types";
