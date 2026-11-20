import { defineConfig } from "@cms/core";
import { components, highlightThemes, pages, remoteHosts, tokens, types } from "./src/generated/config";

// The schema is generated from the Builder export (src/generated, never edited by hand). Site choices go in
// import.config.ts, and settings the generator doesn't make go here.
export default defineConfig({
  components,
  types,
  pages,
  tokens,
  richText: { highlightThemes },
  remoteHosts,
});
