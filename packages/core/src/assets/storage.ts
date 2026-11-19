import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";

/** Where uploaded files and their resized copies are kept. Keys are slash-separated paths of plain names. */
export interface AssetStorage {
  put(key: string, data: Uint8Array): Promise<void>;
  get(key: string): Promise<Uint8Array | null>;
  /** Removes one object. Removing what isn't there is not an error. */
  delete(key: string): Promise<void>;
  /** Removes every object whose key starts with `prefix/`. */
  deleteAll(prefix: string): Promise<void>;
  /** Keys under `prefix/`, for tests and housekeeping. */
  list(prefix: string): Promise<string[]>;
  /** The public URL of an object. `baseUrl` is the path the host serves the storage under. */
  url(key: string): string;
  readonly baseUrl: string;
}

const SEGMENT = /^[A-Za-z0-9_][A-Za-z0-9._-]*$/;
/** A key is safe when every segment is a plain name: no empty or dot-led segments, so no way out of the root. */
export const isStorageKey = (key: string): boolean => key.length > 0 && key.length <= 512 && key.split("/").every((segment) => SEGMENT.test(segment));

/** Files in a directory on this machine. */
export function fileStorage(options: { dir: string; baseUrl?: string }): AssetStorage {
  const root = resolve(options.dir);
  const baseUrl = (options.baseUrl ?? "/media").replace(/\/$/, "");
  const pathOf = (key: string) => {
    if (!isStorageKey(key)) throw new Error(`Invalid storage key "${key}".`);
    const path = resolve(root, ...key.split("/"));
    if (!path.startsWith(root + sep)) throw new Error(`Invalid storage key "${key}".`);
    return path;
  };
  const missing = (error: unknown) => (error as NodeJS.ErrnoException).code === "ENOENT";
  async function walk(dir: string, prefix: string): Promise<string[]> {
    const entries = await readdir(dir, { withFileTypes: true }).catch((error) => {
      if (missing(error)) return [];
      throw error;
    });
    const keys: string[] = [];
    for (const entry of entries) {
      if (entry.isDirectory()) keys.push(...(await walk(join(dir, entry.name), `${prefix}/${entry.name}`)));
      else keys.push(`${prefix}/${entry.name}`);
    }
    return keys.sort();
  }
  return {
    baseUrl,
    async put(key, data) {
      const path = pathOf(key);
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, data);
    },
    async get(key) {
      try {
        return new Uint8Array(await readFile(pathOf(key)));
      } catch (error) {
        if (missing(error) || (error as NodeJS.ErrnoException).code === "EISDIR") return null;
        throw error;
      }
    },
    async delete(key) {
      await rm(pathOf(key), { force: true });
    },
    async deleteAll(prefix) {
      await rm(pathOf(prefix), { recursive: true, force: true });
    },
    list: (prefix) => walk(pathOf(prefix), prefix),
    url: (key) => `${baseUrl}/${key}`,
  };
}
