import { defineConfig, purgeTargetsFromEnv, region } from "@cms/core";
import { codePages, colorAliases, components, highlightThemes, pages, remoteHosts, tokenAliases, tokens, types } from "./src/schema";
import { siteFooter, siteHeader } from "./src/components/site";
import { iconInput } from "./src/editor/icon-input";
import { liveWrapperStyles } from "./src/design/wrapper";
import { seo } from "@cms/seo";
import { insertGroups } from "./src/schema/insert";
import { scenes } from "./src/editor/scenes";
import { SITE_ZONE } from "./src/dates";

// The schema is source kept by hand (src/schema), ejected from the Builder import (BASE-1, DECISIONS 0118). A change to it
// needs a migration.
export default defineConfig({
  // PURGE-1: Cloudflare, as the live site uses, when CMS_CLOUDFLARE_ZONE and CMS_CLOUDFLARE_TOKEN are set; nothing is sent otherwise.
  purge: () => purgeTargetsFromEnv(),
  components: [...components, siteHeader, siteFooter],
  // The side navigation's groups of types, by what refers to what (GROUP-3): each type declares its group in types.ts.
  // The made-up pages the fragment editor can show a fragment in (PROTO-2).
  // BRAND-2: the editor in USAFacts' name, mark and magenta (palette magenta 500, and 400 on the dark theme).
  editor: { theme: { productName: "USAFacts", logo: "/brand/mark.svg", accent: { light: "#E1197A", dark: "#F03E94" }, outline: "#2f5fe0" }, insert: insertGroups, typeGroups: ["Answer data", "Editorial", "Video", "Calculator data", "Site"], bulkDeleteConfirmAbove: 25, scenes },
  // The header and footer are layout regions, each one component, first filled from the imported entries (SHELL-1).
  layout: { regions: { header: region({ label: "Site header", component: siteHeader }), footer: region({ label: "Site footer", component: siteFooter }) } },
  types,
  pages,
  codePages,
  tokens,
  tokenAliases,
  // The body text is near-black: pasted text carries the darkest greys of its source, which are residue (RT-3). The
  // content's own colors say so: its two commonest text colors, 8k uses on answer pages alone, are #0f0f0f and #1d1c1d.
  // The previous palette's colors are the new palette's tokens (OWN-4).
  richText: { highlightThemes, bodyColor: "#1d1c1d", colorAliases },
  remoteHosts,
  // The site's hosts, and Builder's preview hosts left in links by mistake (LINK-3): an address on them is its path (INPUT-7).
  site: { hosts: ["usafacts.org", "www.usafacts.org", "builder.usafacts.org", "builder.qa.usafacts.org"], timeZone: SITE_ZONE },
  styleOutput: liveWrapperStyles,
  // ICON-5: an icon field is chosen from the set, by name and picture.
  plugins: [iconInput(), seo()],
});
