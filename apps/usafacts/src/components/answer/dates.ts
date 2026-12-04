import { dayOf, formatDate, SHORT } from "../../shared/dates";

/** "Updated Sep. 29, 2026", as the site writes an update date: no date, nothing. */
export function updatedText(date: unknown): string | undefined {
  const formatted = formatDate(date, SHORT);
  if (!formatted) return undefined;
  const short = formatDate(date, { month: "short" });
  const long = formatDate(date, { month: "long" });
  return `Updated ${short === long ? formatted : formatted.replace(/^(\w+) /, "$1. ")}`;
}

/** The day a date shows, for a <time> element. */
export const isoDate = dayOf;
