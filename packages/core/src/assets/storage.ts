import { mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

/** Where uploaded files and their resized copies are kept. Keys are slash-separated paths of plain names. */
/** How a store that serves its files itself sends one (BLOB-1): a folder ignores both. */
export interface PutOptions {
  contentType?: string;
  cacheControl?: string;
}

export interface AssetStorage {
  put(key: string, data: Uint8Array, options?: PutOptions): Promise<void>;
  get(key: string): Promise<Uint8Array | null>;
  /** Whether an object is there, without reading it. */
  has(key: string): Promise<boolean>;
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

/** Whether the environment names a Blob store (BLOB-1): then `openStorage` gives one, and a folder otherwise. */
export const usesBlobStorage = (env: Record<string, string | undefined> = process.env): boolean => Boolean(env.CMS_BLOB_CONNECTION_STRING || env.CMS_BLOB_ACCOUNT_URL);

/**
 * Where one kind of file is kept: the folder given, or, when the environment names a Blob store, its container for that
 * kind. The Blob adapter is a package of its own, resolved from the app, so core doesn't depend on Azure.
 */
export async function openStorage(kind: "media" | "build" | "kept", folder: { dir: string; baseUrl?: string; prefix?: string }, env: Record<string, string | undefined> = process.env): Promise<AssetStorage> {
  if (!usesBlobStorage(env)) return fileStorage(folder);
  let entry: string;
  try {
    entry = createRequire(join(process.cwd(), "package.json")).resolve("@cms/azure-blob");
  } catch {
    throw new Error("A Blob store is set (CMS_BLOB_CONNECTION_STRING or CMS_BLOB_ACCOUNT_URL), but this app doesn't depend on @cms/azure-blob. Add it to the app's dependencies.");
  }
  const blob = (await import(/* @vite-ignore */ pathToFileURL(entry).href)) as { storageFromEnv(kind: string, options: { baseUrl?: string; prefix?: string }, env: Record<string, string | undefined>): AssetStorage };
  return blob.storageFromEnv(kind, { baseUrl: folder.baseUrl ?? "/media", ...(folder.prefix ? { prefix: folder.prefix } : {}) }, env);
}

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
    async has(key) {
      return stat(pathOf(key)).then(
        (found) => found.isFile(),
        () => false,
      );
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
