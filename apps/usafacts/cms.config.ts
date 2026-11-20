import { defineConfig } from "@cms/core";
import { colorAliases, components, highlightThemes, pages, remoteHosts, tokens, types } from "./src/generated/config";

// The schema is generated from the Builder export (src/generated, never edited by hand). Site choices go in
// import.config.ts, and settings the generator doesn't make go here.
export default defineConfig({
  components,
  types,
  pages,
  tokens,
  // The body text is near-black: pasted text carries the darkest greys of its source, which are residue (RT-3). The
  // content's own colors say so: its two commonest text colors, 8k uses on answer pages alone, are #0f0f0f and #1d1c1d.
  // The previous palette's colors are the new palette's tokens (OWN-4, from import.config.ts).
  richText: { highlightThemes, bodyColor: "#1d1c1d", colorAliases },
  remoteHosts,
});
