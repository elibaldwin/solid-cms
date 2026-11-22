import { createHash } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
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

const KEPT_NAME = /^[\w-]+-[0-9a-f]{16}\.json$/;

/**
 * A kept copy, as this origin serves it at `servedAt`: only what is already on disk, and never a request to another
 * host. Undefined for any other address, or a copy that isn't kept.
 */
export async function keptJsonResponse(dir: string, servedAt: string, pathname: string): Promise<Response | undefined> {
  if (!pathname.startsWith(`${servedAt}/`)) return undefined;
  const name = pathname.slice(servedAt.length + 1);
  if (!KEPT_NAME.test(name)) return undefined;
  try {
    const body = await readFile(join(dir, name));
    return new Response(body, { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=3600" } });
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
  const fetchJson = options.fetch ?? ((url: string, init: RequestInit) => fetch(url, init));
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
      return JSON.parse(await readFile(keptFile(options.dir, url), "utf8")) as unknown;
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
        const file = keptFile(options.dir, url);
        await mkdir(options.dir, { recursive: true });
        await writeFile(`${file}.part`, text);
        await rename(`${file}.part`, file);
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
          answers[id] = options.servedAt ? { href: `${options.servedAt}/${basename(keptFile(options.dir, id))}` } : value;
        }),
      );
      return answers;
    },
    watch(changed) {
      watchers.add(changed);
    },
  };
}
