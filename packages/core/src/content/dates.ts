/** Dates as a site shows them, in its time zone (TZ-1 to TZ-3). Plain data: it runs anywhere, the browser included. */

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const parts = (zone: string, at: number) =>
  Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(at).map((part) => [part.type, part.value]));

/** How far the zone's clocks are ahead of UTC at that moment, in minutes. */
export function offsetMinutes(zone: string, at: number): number {
  const p = parts(zone, at);
  const wall = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute), Number(p.second));
  return Math.round((wall - Math.floor(at / 1000) * 1000) / 60_000);
}

/** The moment a day ("2026-12-01") begins in the zone, as an ISO instant. */
export function zoneMidnight(day: string, zone: string): string {
  const utc = Date.parse(`${day}T00:00:00Z`);
  let at = utc - offsetMinutes(zone, utc) * 60_000;
  at = utc - offsetMinutes(zone, at) * 60_000;
  return new Date(at).toISOString();
}

/**
 * TZ-3: a date and time that is a day someone picked: exactly midnight UTC, or exactly on the hour from 04:00 to
 * 08:00 UTC, which is midnight in a mainland US zone. Its day, or nothing for a real time.
 */
export function pickedDay(value: string): string | undefined {
  const at = new Date(value);
  if (Number.isNaN(at.getTime()) || at.getUTCMinutes() !== 0 || at.getUTCSeconds() !== 0 || at.getUTCMilliseconds() !== 0) return undefined;
  const hour = at.getUTCHours();
  return hour === 0 || (hour >= 4 && hour <= 8) ? at.toISOString().slice(0, 10) : undefined;
}

/** TZ-3: a picked day as midnight in the site's zone on that day; a real time as it is. */
export function dayAsSiteMidnight(value: string, zone: string | undefined): string {
  const day = zone && zone !== "UTC" ? pickedDay(value) : undefined;
  return day ? zoneMidnight(day, zone!) : value;
}

const isDay = (value: unknown): value is string => typeof value === "string" && DAY.test(value);
const instant = (value: unknown): Date | undefined => {
  if (typeof value !== "string" && typeof value !== "number" && !(value instanceof Date)) return undefined;
  const at = new Date(value);
  return Number.isNaN(at.getTime()) ? undefined : at;
};

/**
 * TZ-2: a date as the site writes it, in its zone; a site with none writes UTC. A day ("2026-12-01") is that day
 * wherever it is read.
 */
export function siteDate(value: unknown, zone: string | undefined, options: Intl.DateTimeFormatOptions): string | undefined {
  const at = isDay(value) ? new Date(`${value}T00:00:00Z`) : instant(value);
  return at && new Intl.DateTimeFormat("en-US", { ...options, timeZone: isDay(value) ? "UTC" : (zone ?? "UTC") }).format(at);
}

/** TZ-2: the day the site shows for a date, as "2026-12-01", for a `<time datetime>`. */
export function siteDay(value: unknown, zone: string | undefined): string | undefined {
  if (isDay(value)) return value;
  const at = instant(value);
  if (!at) return undefined;
  const p = parts(zone ?? "UTC", at.getTime());
  return `${p.year}-${p.month}-${p.day}`;
}

/** TZ-2: the year it is in the site's zone. */
export const siteYear = (zone: string | undefined, now: Date = new Date()): number => Number(parts(zone ?? "UTC", now.getTime()).year);

/** TZ-1: a zone by its name and its offset on that date, "Pacific time (UTC−8)": the browser's own without one. */
export function zoneLabel(at: Date, zone?: string): string {
  const named = (style: "longGeneric" | "longOffset") => new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: style }).formatToParts(at).find((part) => part.type === "timeZoneName")?.value ?? "";
  const name = named("longGeneric").replace(/ Time$/, " time");
  const minutes = zone ? offsetMinutes(zone, at.getTime()) : -at.getTimezoneOffset();
  const hours = Math.floor(Math.abs(minutes) / 60);
  const rest = Math.abs(minutes) % 60;
  const offset = minutes === 0 ? "UTC" : `UTC${minutes < 0 ? "−" : "+"}${hours}${rest ? `:${String(rest).padStart(2, "0")}` : ""}`;
  return name && !name.startsWith("GMT") ? `${name} (${offset})` : offset;
}
