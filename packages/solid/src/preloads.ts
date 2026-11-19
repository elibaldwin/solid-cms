import { ISLAND_DATA_ID } from "./islands";

/**
 * Solid preloads the shared chunks of lazy components even when they render under NoHydration.
 * A page with no islands runs no JavaScript, so those preloads are dropped.
 */
export function withoutUnusedPreloads(html: string): string {
  if (html.includes(`id="${ISLAND_DATA_ID}"`)) return html;
  return html.replace(/<link rel="modulepreload"[^>]*>/g, "");
}
