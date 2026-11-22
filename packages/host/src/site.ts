import { queryUrlParams, type CmsConfig, type Db } from "@cms/core";
import { createAssetLibrary, fileStorage, sharpTransformer, type AssetLibrary } from "@cms/core/assets";
import { assertInSync, migrate } from "@cms/core/migrate";
import { createCms, createTaggedCache, ensureRegions, externalTag, type Cms, type ExternalSources, type TaggedCache } from "@cms/core/server";

type Migrations = Parameters<typeof migrate>[2];

/** A rendered published page and what it was built from. */
export interface CachedPage {
  html: string;
  deps: string[];
}

/** One running site: its CMS, its uploaded files, and its cache of rendered pages. */
export interface Site {
  cms: Promise<Cms>;
  assets: Promise<AssetLibrary>;
  pageCache: TaggedCache<CachedPage>;
  /** The part of a query string that decides what a page shows: the parameters its queries read. Everything else is ignored. */
  queryParams(url: URL): Record<string, string>;
}

/** How much rendered HTML a process keeps by default: CMS_PAGE_CACHE_BYTES, or 64 MB. */
export const PAGE_CACHE_BYTES = Number(process.env.CMS_PAGE_CACHE_BYTES ?? 64 * 1024 * 1024);
/** A cached page's size, about: its HTML and its dependency ids, at two bytes a character. */
export const cachedPageBytes = (page: CachedPage) => 2 * (page.html.length + page.deps.reduce((sum, dep) => sum + dep.length + 1, 0));

/**
 * Where uploaded files are kept for a database: a folder per database, so two never share files and seeding one can't
 * touch another's. CMS_MEDIA_DIR names it outright.
 */
export const mediaDirFor = (url: string, pglite = false) => process.env.CMS_MEDIA_DIR ?? `.data/media/${pglite ? "pglite" : new URL(url).pathname.slice(1)}`;

/** Uploaded files kept in a folder on this machine, served from /media, with resized copies made on request. */
export const mediaLibrary = (cms: Cms, dir: string): AssetLibrary =>
  createAssetLibrary({ cms, storage: fileStorage({ dir, baseUrl: "/media" }), transformer: sharpTransformer() });

/** A source that learns an id's value changed (an answer that came late) drops the cached pages that show it. */
export function watchSources(sources: ExternalSources, pageCache: Pick<TaggedCache<CachedPage>, "invalidate">): void {
  for (const [name, source] of Object.entries(sources)) source.watch?.((ids) => void pageCache.invalidate(ids.map((id) => externalTag(name, id))));
}

/** Scheduled publishing, in this process: every so often, whatever has come due is done, one run at a time. */
function startScheduler(cms: Cms, everyMs: number): void {
  if (!(everyMs > 0)) return;
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      for (const item of await cms.runScheduled()) {
        if (!item.ok) console.warn(`Scheduled ${item.action} of "${item.entry}" failed: ${item.error}`);
      }
    } catch (error) {
      console.warn("Scheduled publishing couldn't run:", error);
    } finally {
      running = false;
    }
  };
  // It doesn't keep the process alive on its own.
  (setInterval(() => void tick(), everyMs) as { unref?: () => void }).unref?.();
  void tick();
}

/**
 * Connects a site to its database. Startup never migrates or seeds a database that persists: that is `cms migrate`
 * and the host's seed script, and startup only checks they were run. The one exception is a throwaway database
 * (in-memory PGlite), which starts empty every time.
 */
export function createSite(options: {
  config: CmsConfig;
  migrations: Migrations;
  openDb(): Promise<Db>;
  mediaDir: string;
  throwaway?: boolean;
  seed?(cms: Cms, assets: AssetLibrary): Promise<void>;
  /** The systems the content's external fields refer into (see `f.external`). */
  sources?: ExternalSources;
  /**
   * How often, in milliseconds, scheduled publishing looks for changes whose time has come. 0 turns it off.
   * Defaults to CMS_SCHEDULER_MS, or 30 seconds.
   */
  schedulerMs?: number;
}): Site {
  // Held on globalThis so a dev-server module reload keeps the one database connection and the one cache.
  const holder = globalThis as { __cmsSite?: Site };
  if (holder.__cmsSite) return holder.__cmsSite;
  // Bounded, least recently used first out (ACCESS-3): its keys include the query parameters a page reads.
  const pageCache = createTaggedCache<CachedPage>({ maxBytes: PAGE_CACHE_BYTES, sizeOf: cachedPageBytes });
  watchSources(options.sources ?? {}, pageCache);
  const started = (async () => {
    const db = await options.openDb();
    if (options.throwaway) await migrate(db, options.config, options.migrations);
    await assertInSync(db, options.config, options.migrations);
    // Every server process on this database hears every publish, so none keeps serving a page that changed.
    const cms = createCms({ config: options.config, db, migrations: options.migrations, shareInvalidations: !options.throwaway, ...(options.sources ? { sources: options.sources } : {}) });
    const assets = mediaLibrary(cms, options.mediaDir);
    // Publishing or unpublishing an entry drops every cached page that was built from it, directly or through references.
    cms.onInvalidate((event) => void pageCache.invalidate(event.tags));
    if (options.throwaway) {
      await options.seed?.(cms, assets);
      await ensureRegions(cms, options.config);
    }
    startScheduler(cms, options.schedulerMs ?? Number(process.env.CMS_SCHEDULER_MS ?? 30_000));
    return { cms, assets };
  })();
  const read = queryUrlParams(options.config);
  return (holder.__cmsSite = {
    cms: started.then((site) => site.cms),
    assets: started.then((site) => site.assets),
    pageCache,
    queryParams(url) {
      const params: Record<string, string> = {};
      for (const name of read) {
        const value = url.searchParams.get(name);
        if (value !== null && value !== "" && value.length <= 64) params[name] = value;
      }
      return params;
    },
  });
}
