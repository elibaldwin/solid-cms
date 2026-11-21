import type { LogEntry } from "../types";

// This module runs first, before anything on the page, so the hooks see every error from the start.
const MAX = 100;
const flag = "__qaOverlay";
/** False when the script has run in this window already. */
export const firstRun = !(flag in window);
(window as unknown as Record<string, boolean>)[flag] = true;

export const logs: LogEntry[] = [];
const listeners: ((entry: LogEntry) => void)[] = [];
export const onLog = (listener: (entry: LogEntry) => void) => listeners.push(listener);

export function record(entry: LogEntry) {
  logs.push(entry);
  if (logs.length > MAX) logs.splice(0, logs.length - MAX);
  for (const listener of listeners) listener(entry);
}

const describe = (value: unknown): string => {
  if (value instanceof Error) return value.stack ?? `${value.name}: ${value.message}`;
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
};
const add = (level: LogEntry["level"], values: unknown[]) => record({ level, message: values.map(describe).join(" ").slice(0, 4000), at: new Date().toISOString() });

if (firstRun) {
  for (const level of ["error", "warn"] as const) {
    const original = console[level];
    console[level] = (...values: unknown[]) => {
      try {
        add(level, values);
      } catch {}
      original.apply(console, values);
    };
  }
  window.addEventListener("error", (event) => add("uncaught", [event.error ?? event.message]));
  window.addEventListener("unhandledrejection", (event) => add("rejection", [event.reason]));
}
