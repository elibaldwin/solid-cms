import type { GlobalSelect } from "@cms/core/server";

/** What every page reads beside itself: the site's settings, the footer fragment they name, and the main menu. */
export const globals: Record<string, GlobalSelect> = {
  // The footer is a fragment: its blocks come back with the page, in `fragments`.
  settings: { type: "siteSettings", select: { siteName: true, tagline: true, footerText: true, footer: { name: true } } },
  nav: { type: "menu", where: { name: "main" }, select: { items: true } },
};
