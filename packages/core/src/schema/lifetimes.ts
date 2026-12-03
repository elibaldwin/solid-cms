import { ConfigError } from "./config";

/** A length of time: seconds, or a number with s, m, h or d ("30m", "1h", "1d"). */
export type Duration = number | `${number}${"s" | "m" | "h" | "d"}`;

/**
 * How long a page may be kept (FRESH-1): by a browser, by a CDN, and how long a CDN may go on serving it while it
 * fetches a new one, or while the site is failing. Sent as `Cache-Control`.
 */
export interface Lifetimes {
  browser?: Duration;
  cdn?: Duration;
  staleWhileRevalidate?: Duration;
  staleIfError?: Duration;
}

/** Lifetimes in seconds. */
export type Seconds = { readonly [Key in keyof Lifetimes]?: number };

const UNIT = { s: 1, m: 60, h: 3600, d: 86400 } as const;

/** A duration in seconds; a mistake is refused, naming where it was written. */
export function seconds(value: Duration, where: string): number {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) return Math.floor(value);
  const match = typeof value === "string" ? /^(\d+(?:\.\d+)?)([smhd])$/.exec(value) : null;
  if (!match) throw new ConfigError(`${where} is "${String(value)}": give seconds, or a number with s, m, h or d, like "30m" or "1h".`);
  return Math.floor(Number(match[1]) * UNIT[match[2] as keyof typeof UNIT]);
}

/** Lifetimes in seconds, each checked. */
export function lifetimeSeconds(lifetimes: Lifetimes | undefined, where: string): Seconds {
  const out: { -readonly [Key in keyof Lifetimes]?: number } = {};
  for (const key of ["browser", "cdn", "staleWhileRevalidate", "staleIfError"] as const) {
    const value = lifetimes?.[key];
    if (value !== undefined) out[key] = seconds(value, `${where}'s ${key}`);
  }
  return out;
}
