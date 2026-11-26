// BASE-2: what of the live site this prototype leaves out, in one place. The routes (cms.config.ts), the coverage
// script and the component table read it. The content stays in the database and the editor, so the import stays whole.

/** Page types with no public route: the scale process's templates, which only its own editor preview showed. */
export const privatePageTypes: ReadonlySet<string> = new Set(["scale-content-template"]);

/** Components of the scale process: they stay placeholders, and don't count against coverage. */
export const isExcludedComponent = (name: string): boolean => name.startsWith("ScaleContent");

/**
 * The app serves pages, assets and the CMS's own routes, and nothing else: none of the live site's API, template or
 * admin routes exists here; the search is the site's own page (SEARCH-1). Recorded for the component table; no route is declared to exclude it.
 */
export const excludedRoutes = ["/api/*", "/templates/*", "the live site's admin and preview routes"] as const;
