import { siteDate, siteDay, siteYear } from "@cms/core";

/** The zone the site shows dates in (TZ-2), as live's readers are mostly on US time. cms.config.ts names it too. */
export const SITE_ZONE = "America/Los_Angeles";

/** "Jun 23, 2025", "June 23, 2025" or "Jun": a date as the site writes it, the day it is in the site's zone. */
export const formatDate = (value: unknown, options: Intl.DateTimeFormatOptions): string | undefined => siteDate(value, SITE_ZONE, options);
export const SHORT: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" };
export const LONG: Intl.DateTimeFormatOptions = { month: "long", day: "numeric", year: "numeric" };
/** The day a date shows, for a `<time datetime>`. */
export const dayOf = (value: unknown): string | undefined => siteDay(value, SITE_ZONE);
/** The year it is where the site is. */
export const thisYear = (): number => siteYear(SITE_ZONE);

/** "Updated Sep. 29, 2026", as the site writes an update date: no date, nothing. */
export function updatedText(date: unknown): string | undefined {
  const formatted = formatDate(date, SHORT);
  if (!formatted) return undefined;
  const short = formatDate(date, { month: "short" });
  const long = formatDate(date, { month: "long" });
  return `Updated ${short === long ? formatted : formatted.replace(/^(\w+) /, "$1. ")}`;
}
