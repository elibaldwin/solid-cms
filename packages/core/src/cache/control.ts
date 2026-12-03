import type { Seconds } from "../schema/lifetimes";

/** What must never be kept (FRESH-3). */
export const NO_STORE = "no-store";

/**
 * The `Cache-Control` of a page: its own lifetimes over the site's, field by field. A page that draws a list allowed to
 * go stale (FRESH-2) is kept no longer than that list's tolerance, whatever else is set. With nothing set and no
 * tolerance, there is none (CACHE-4). A browser told nothing keeps nothing once anything else is set.
 */
export function cacheControl(site: Seconds, own: Seconds | undefined, tolerance?: number): string | undefined {
  const merged = { ...site, ...own };
  const cap = (value: number | undefined) => (tolerance === undefined ? value : Math.min(value ?? tolerance, tolerance));
  const cdn = cap(merged.cdn);
  const browser = merged.browser === undefined ? undefined : cap(merged.browser);
  const parts: string[] = [];
  if (browser !== undefined || cdn !== undefined || merged.staleWhileRevalidate !== undefined || merged.staleIfError !== undefined) parts.push(`max-age=${browser ?? 0}`);
  if (cdn !== undefined) parts.push(`s-maxage=${cdn}`);
  if (merged.staleWhileRevalidate !== undefined) parts.push(`stale-while-revalidate=${merged.staleWhileRevalidate}`);
  if (merged.staleIfError !== undefined) parts.push(`stale-if-error=${merged.staleIfError}`);
  return parts.length > 0 ? parts.join(", ") : undefined;
}
