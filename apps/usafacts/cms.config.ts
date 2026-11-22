import { defineConfig } from "@cms/core";
import { colorAliases, components, highlightThemes, pages, remoteHosts, tokens, types } from "./src/schema";
import { privatePageTypes } from "./src/scope";

// The schema is source kept by hand (src/schema), ejected from the Builder import (BASE-1, DECISIONS 0118). A change to it
// needs a migration.
export default defineConfig({
  components,
  types,
  pages: pages.map((def) => (privatePageTypes.has(def.name) ? { ...def, public: false as const } : def)),
  tokens,
  // The body text is near-black: pasted text carries the darkest greys of its source, which are residue (RT-3). The
  // content's own colors say so: its two commonest text colors, 8k uses on answer pages alone, are #0f0f0f and #1d1c1d.
  // The previous palette's colors are the new palette's tokens (OWN-4).
  richText: { highlightThemes, bodyColor: "#1d1c1d", colorAliases },
  remoteHosts,
});
