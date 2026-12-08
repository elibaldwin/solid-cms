import { readdirSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

/**
 * BLOB-2: CMS_STATIC_URL is the public address a build's files are read from (its scripts, the stylesheet, fonts and
 * icons in the app's public folder), where `cms upload` put them. A page's links to them are drawn there; a link to
 * anything else is left. Unset, the server serves them as it always has.
 */
export interface BuiltAddress {
  base: string;
  /** Each file of the build, as the path the server answers it at. */
  files: ReadonlySet<string>;
}

/** The build's client files, beside the server's own folder, as the server answers them. */
export const clientDir = () => resolve(dirname(process.argv[1] ?? "."), "../client");

export function builtFiles(dir: string): Set<string> {
  const files = new Set<string>();
  const walk = (at: string) => {
    for (const entry of readdirSync(at, { withFileTypes: true })) {
      const path = join(at, entry.name);
      if (entry.isDirectory()) walk(path);
      else files.add(`/${relative(dir, path).split("\\").join("/")}`);
    }
  };
  try {
    walk(dir);
  } catch {
    return new Set();
  }
  return files;
}

export function builtAddressFromEnv(env: Record<string, string | undefined> = process.env, dir = clientDir()): BuiltAddress | undefined {
  const base = env.CMS_STATIC_URL?.replace(/\/$/, "");
  return base ? { base, files: builtFiles(dir) } : undefined;
}

export const builtUrl = (path: string, at: BuiltAddress | undefined): string => (at && at.files.has(path) ? at.base + path : path);

/**
 * A page's HTML with each quoted path to a build file at the static address: its links, and the map hydration loads
 * the islands' scripts from, which must be the same files as the entry's, or a page would hold two copies of Solid.
 */
export const addressBuiltHtml = (html: string, at: BuiltAddress | undefined): string =>
  at ? html.replace(/(["'])(\/[^"'?#\s<>]*)(?=["'?#])/g, (whole, quote: string, path: string) => (at.files.has(path) ? quote + at.base + path : whole)) : html;

/** A stylesheet's `url(/…)` to the build's files, drawn at the static address. */
export const addressBuiltCss = (css: string, at: BuiltAddress | undefined): string =>
  at ? css.replace(/url\((["']?)(\/[^"')?#]*)/g, (whole, quote: string, path: string) => (at.files.has(path) ? `url(${quote}${at.base}${path}` : whole)) : css;
