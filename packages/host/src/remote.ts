import { createHash } from "node:crypto";
import { appendFile, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { isStorageKey, openStorage, usesBlobStorage } from "@cms/core/assets";
import type { ExternalSource } from "@cms/core/server";

export interface RemoteJsonOptions {
  /** Where the copies are kept, one file per address. */
  dir: string;
  /** The hosts it reads from, over https. An address anywhere else gets no answer, and isn't requested. */
  hosts: readonly string[];
  /** How long a page waits for an address it has no copy of. Past it the page goes without, and the read goes on. */
  waitMs?: number;
  /** How long one read may take in all. */
  timeoutMs?: number;
  /** How long a read that failed is remembered, so pages don't ask again until it has passed. */
  retryMs?: number;
  /** The largest answer kept, in bytes. */
  maxBytes?: number;
  fetch?: (url: string, init: RequestInit) => Promise<Response>;
  /**
   * Where this origin serves the kept copies (keptJsonResponse). When given, a page gets the address of its copy,
   * `{ href }`, and fetches it when it needs it, so the data isn't written into the page.
   */
  servedAt?: string;
}

/**
 * A test run's own folder for the kept copies (CMS_REMOTE_DIR), which the e2e config gives its servers, empty at the
 * run's start. Elsewhere, the folder the app names.
 */
export const keptDir = (dir: string) => process.env.CMS_REMOTE_DIR ?? dir;

/**
 * A test run's stand-in for every remote host (CMS_REMOTE_STANDIN, which the e2e config sets): no host is asked. Each
 * address it is asked for is written to its file, one a line, and answered as missing.
 */
function standIn(log: string) {
  return async (url: string) => {
    await mkdir(dirname(log), { recursive: true });
    await appendFile(log, `${url}\n`);
    return new Response(null, { status: 404 });
  };
}

const KEPT_NAME = /^[\w-]+-[0-9a-f]{16}\.json$/;

/** Where the kept copies are read and written: a folder, or one store all of a site's processes share. */
interface KeptStore {
  read(name: string): Promise<Uint8Array | null>;
  write(name: string, text: string): Promise<void>;
}

const stores = new Map<string, Promise<KeptStore>>();

/**
 * BLOB-4: the folder by default, and a test run's own (CMS_REMOTE_DIR) always. When the environment names a Blob store,
 * its "kept" container, under the folder's name, so a new process or another replica reads what one kept.
 */
export function keptStore(dir: string): Promise<KeptStore> {
  const at = keptDir(dir);
  let store = stores.get(at);
  if (!store) {
    store = (async (): Promise<KeptStore> => {
      if (!usesBlobStorage() || process.env.CMS_REMOTE_DIR) {
        return {
          read: (name) => readFile(join(at, name)).then((body) => new Uint8Array(body), () => null),
          async write(name, text) {
            await mkdir(at, { recursive: true });
            await writeFile(join(at, `${name}.part`), text);
            await rename(join(at, `${name}.part`), join(at, name));
          },
        };
      }
      const blob = await openStorage("kept", { dir: at, baseUrl: "", prefix: basename(at) });
      // A name a store key can't start with (an address with no name of its own) gets a mark in front.
      const key = (name: string) => (isStorageKey(name) ? name : `_${name}`);
      return { read: (name) => blob.get(key(name)), write: (name, text) => blob.put(key(name), new TextEncoder().encode(text), { contentType: "application/json; charset=utf-8" }) };
    })();
    stores.set(at, store);
  }
  return store;
}

/**
 * A kept copy, as this origin serves it at `servedAt`: only what is already on disk, and never a request to another
 * host. Undefined for any other address, or a copy that isn't kept.
 */
export async function keptJsonResponse(dir: string, servedAt: string, pathname: string): Promise<Response | undefined> {
  if (!pathname.startsWith(`${servedAt}/`)) return undefined;
  const name = pathname.slice(servedAt.length + 1);
  if (!KEPT_NAME.test(name)) return undefined;
  try {
    const body = await (await keptStore(dir)).read(name);
    if (!body) return undefined;
    return new Response(body as ConstructorParameters<typeof Response>[0], { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=3600" } });
  } catch {
    return undefined;
  }
}

/** A copy's file: readable at a glance, and one per address. */
export const keptFile = (dir: string, url: string) => {
  const name = (new URL(url).pathname.split("/").pop() ?? "").replace(/\.json$/i, "").replace(/[^\w-]+/g, "-").slice(0, 80);
  return join(dir, `${name}-${createHash("sha256").update(url).digest("hex").slice(0, 16)}.json`);
};

/**
 * JSON on another host, as an external source (`f.external`): the field holds the address, and a page gets the JSON in
 * its one read (CHART-8). Each answer is kept on disk, so a page whose data is kept makes no request. A page never waits
 * longer than `waitMs` for one: past it the page is sent without, the read goes on, and when it lands the pages that
 * showed nothing are dropped from the cache. A read that failed isn't tried again until `retryMs` has passed.
 */
export function remoteJsonSource(options: RemoteJsonOptions): ExternalSource {
  const waitMs = options.waitMs ?? 1500;
  const timeoutMs = options.timeoutMs ?? 20_000;
  const retryMs = options.retryMs ?? 10 * 60_000;
  const maxBytes = options.maxBytes ?? 8 * 1024 * 1024;
  const dir = keptDir(options.dir);
  const store = keptStore(options.dir);
  const stand = process.env.CMS_REMOTE_STANDIN;
  const fetchJson = stand ? standIn(stand) : (options.fetch ?? ((url: string, init: RequestInit) => fetch(url, init)));
  const hosts = new Set(options.hosts);
  const failedUntil = new Map<string, number>();
  const reading = new Map<string, { read: Promise<unknown>; waitedOut: boolean }>();
  const watchers = new Set<(ids: readonly string[]) => void>();

  const allowed = (address: string) => {
    try {
      const url = new URL(address);
      return url.protocol === "https:" && hosts.has(url.host);
    } catch {
      return false;
    }
  };

  async function kept(url: string): Promise<unknown> {
    try {
      const body = await (await store).read(basename(keptFile(dir, url)));
      return body ? (JSON.parse(new TextDecoder().decode(body)) as unknown) : undefined;
    } catch {
      return undefined;
    }
  }

  function start(url: string) {
    const entry = { waitedOut: false, read: Promise.resolve<unknown>(undefined) };
    entry.read = (async () => {
      try {
        const response = await fetchJson(url, { signal: AbortSignal.timeout(timeoutMs), redirect: "manual" });
        if (!response.ok) throw new Error(`it answered ${response.status}`);
        const text = await response.text();
        if (text.length > maxBytes) throw new Error(`it is larger than ${maxBytes} bytes`);
        const value = JSON.parse(text) as unknown;
        if (typeof value !== "object" || value === null) throw new Error("it isn't a JSON object");
        await (await store).write(basename(keptFile(dir, url)), text);
        if (entry.waitedOut) for (const watcher of watchers) watcher([url]);
        return value;
      } catch (error) {
        failedUntil.set(url, Date.now() + retryMs);
        console.info(`Couldn't read ${url}: ${error instanceof Error ? error.message : String(error)}. It is tried again in ${Math.round(retryMs / 1000)} s.`);
        return undefined;
      } finally {
        reading.delete(url);
      }
    })();
    reading.set(url, entry);
    return entry;
  }

  async function answer(url: string): Promise<unknown> {
    if (!allowed(url)) return undefined;
    const copy = await kept(url);
    if (copy !== undefined) return copy;
    if ((failedUntil.get(url) ?? 0) > Date.now()) return undefined;
    const entry = reading.get(url) ?? start(url);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<undefined>((done) => {
      timer = setTimeout(() => {
        entry.waitedOut = true;
        done(undefined);
      }, waitMs);
    });
    try {
      return await Promise.race([entry.read, late]);
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    async resolve(ids) {
      const answers: Record<string, unknown> = {};
      await Promise.all(
        ids.map(async (id) => {
          const value = await answer(id);
          if (value === undefined) return;
          answers[id] = options.servedAt ? { href: `${options.servedAt}/${basename(keptFile(dir, id))}` } : value;
        }),
      );
      return answers;
    },
    watch(changed) {
      watchers.add(changed);
    },
  };
}
