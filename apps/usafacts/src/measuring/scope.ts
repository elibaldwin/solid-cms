// BASE-2: what of the live site this prototype leaves out. Recorded for the component table.

/**
 * The app serves pages, assets and the CMS's own routes, and nothing else: none of the live site's API, template or
 * admin routes exists here; the search is the site's own page (SEARCH-1). No route is declared to exclude it.
 */
export const excludedRoutes = ["/api/*", "/templates/*", "the live site's admin and preview routes"] as const;
