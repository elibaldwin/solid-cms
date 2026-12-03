import { siteDate } from "@cms/core";

/**
 * TZ-1: a date or date-and-time value as Review changes writes it. A day is that day; a time at midnight where the site
 * is, as the import makes a picked day, is the site's day; any other time is the reader's own date and time.
 */
export function whenText(value: string, when: "date" | "datetime" | undefined, zone: string | undefined): string {
  if (!value || !when || Number.isNaN(Date.parse(value))) return value;
  const day: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" };
  if (when === "date") return siteDate(`${value.slice(0, 10)}T12:00:00Z`, "UTC", day) ?? value;
  const siteZone = zone ?? "UTC";
  if (siteDate(value, siteZone, { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }) === "00:00:00") return siteDate(value, siteZone, day) ?? value;
  return new Date(value).toLocaleString("en-US", { ...day, hour: "numeric", minute: "2-digit" });
}
