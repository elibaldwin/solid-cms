/** "Updated Sep. 29, 2026", in UTC, as the site writes an update date: no date, nothing. */
export function updatedText(date: unknown): string | undefined {
  if (typeof date !== "string" && typeof date !== "number") return undefined;
  const at = new Date(date);
  if (Number.isNaN(at.getTime())) return undefined;
  const formatted = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(at);
  const short = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" }).format(at);
  const long = new Intl.DateTimeFormat("en-US", { month: "long", timeZone: "UTC" }).format(at);
  return `Updated ${short === long ? formatted : formatted.replace(/^(\w+) /, "$1. ")}`;
}

/** An ISO date for a <time> element. */
export const isoDate = (date: unknown) => (typeof date === "string" || typeof date === "number" ? new Date(date).toISOString().slice(0, 10) : undefined);
