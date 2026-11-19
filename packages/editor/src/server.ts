import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { ADMIN_MANIFEST } from "./vite";

export interface AdminEntries {
  editor: string;
  preview: string;
}

let cached: AdminEntries | undefined;

/**
 * The URLs of the built editor and preview scripts, read from the admin manifest.
 * By default the manifest is found next to the running server (`dist/server` beside `dist/client`).
 */
export function adminEntries(manifestPath = resolve(dirname(process.argv[1] ?? "."), "../client", ADMIN_MANIFEST)): AdminEntries {
  if (cached) return cached;
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as Record<string, { file: string; name?: string; isEntry?: boolean }>;
  const entry = (name: string) => {
    const found = Object.values(manifest).find((candidate) => candidate.isEntry && candidate.name === name);
    if (!found) throw new Error(`The admin manifest at ${manifestPath} has no "${name}" entry.`);
    return `/${found.file}`;
  };
  return (cached = { editor: entry("editor"), preview: entry("preview") });
}
