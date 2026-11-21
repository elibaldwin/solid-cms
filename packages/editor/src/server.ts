import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { ADMIN_MANIFEST } from "./vite";

export interface AdminEntries {
  editor: string;
  preview: string;
  /** The stylesheets the editor's script depends on. The host links them in the editor's document. */
  editorCss: string[];
}

interface ManifestChunk {
  file: string;
  name?: string;
  isEntry?: boolean;
  imports?: string[];
  css?: string[];
}

let cached: AdminEntries | undefined;

/**
 * The URLs of the built editor and preview scripts and the editor's stylesheets, read from the admin manifest.
 * By default the manifest is found next to the running server (`dist/server` beside `dist/client`).
 */
export function adminEntries(manifestPath = resolve(dirname(process.argv[1] ?? "."), "../client", ADMIN_MANIFEST)): AdminEntries {
  if (cached) return cached;
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as Record<string, ManifestChunk>;
  const entry = (name: string) => {
    const found = Object.entries(manifest).find(([, candidate]) => candidate.isEntry && candidate.name === name);
    if (!found) throw new Error(`The admin manifest at ${manifestPath} has no "${name}" entry.`);
    return found;
  };
  // Stylesheets of the entry and of every chunk it imports statically.
  const cssOf = (key: string, seen = new Set<string>()): string[] => {
    if (seen.has(key)) return [];
    seen.add(key);
    const chunk = manifest[key];
    // Dependencies first, so a chunk's own rules come after the ones it builds on.
    return chunk ? [...(chunk.imports ?? []).flatMap((imported) => cssOf(imported, seen)), ...(chunk.css ?? [])] : [];
  };
  const [editorKey, editor] = entry("editor");
  return (cached = { editor: `/${editor.file}`, preview: `/${entry("preview")[1].file}`, editorCss: [...new Set(cssOf(editorKey))].map((file) => `/${file}`) });
}

// The editor's frame, drawn by the server before the editor's script takes over (NAV-3).
export { frameHtml } from "./shell/frame";
