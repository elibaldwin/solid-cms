import { queryUrlParams, type CmsConfig, type Db } from "@cms/core";
import { createAssetLibrary, fileStorage, openStorage, setMediaAddress, sharpTransformer, SIZES_META, type AssetLibrary, type AssetStorage } from "@cms/core/assets";
import { migrate, migrationStatus, OutOfSyncError, readMeta, type MigrationStatus } from "@cms/core/migrate";
import { codePageClashes, createCms, createRedirectMap, createTaggedCache, ensureRegions, externalTag, type Cms, type ExternalSources, type RedirectMap, type TaggedCache } from "@cms/core/server";

type Migrations = Parameters<typeof migrate>[2];

/** A rendered published page and what it was built from. */
export interface CachedPage {
  html: string;
  deps: string[];
  /** Its type, for how long it may be kept (FRESH-1). */
  type?: string;
  /** A "not found", or a redirect and where it leads (PURGE-3): kept like a page, and purged by its address. */
  status?: 301 | 404;
  location?: string;
  /** When it has to be read again, in ms, when it draws a list that may be stale (FRESH-2). */
  until?: number;
}

/** Where a site is in starting (SHIP-4): a database behind the build is waited on, and a failure is final. */
export type SiteStartup = { state: "starting" } | { state: "ready" } | { state: "behind"; pending: string[] } | { state: "failed" };

/** How often a site whose database is behind looks again: CMS_MIGRATIONS_RECHECK_MS, or 5 seconds. */
export const MIGRATIONS_RECHECK_MS = Number(process.env.CMS_MIGRATIONS_RECHECK_MS ?? 5000);

/**
 * Waits until the database has every migration the build has (SHIP-4), saying which it lacks meanwhile. A database
 * ahead of the build, with a migration the build doesn't know, is taken: migrations keep working with the code before
 * them, so a rollback and a deploy's older processes run on it. A config that no migration describes is a build's fault,
 * and fails.
 */
export async function awaitMigrations(status: () => Promise<MigrationStatus>, known: readonly string[], behind: (pending: string[]) => void, everyMs = MIGRATIONS_RECHECK_MS): Promise<void> {
  for (;;) {
    const now = await status();
    if (now.pending.length > 0) {
      behind(now.pending);
      await new Promise((done) => setTimeout(done, everyMs));
      continue;
    }
    if (now.inSync || now.applied.some((id) => !known.includes(id))) return;
    throw new OutOfSyncError('The database schema and cms.config.ts are out of sync. Run "cms migrate:generate", then "cms migrate".');
  }
}

/** One running site: its CMS, its uploaded files, and its cache of rendered pages. */
export interface Site {
  cms: Promise<Cms>;
  assets: Promise<AssetLibrary>;
  pageCache: TaggedCache<CachedPage>;
  /** Where each redirect ends, for drawing links straight there (REDIR-7). A change to it drops every cached page. */
  redirectEnds?: Promise<RedirectMap>;
  /** The part of a query string that decides what a page shows: the parameters its queries read. Everything else is ignored. */
  queryParams(url: URL): Record<string, string>;
  /** Where it is in starting, for the readiness check. */
  startup?(): SiteStartup;
}

/** The tag every cached page carries, since any page's links may lead through a redirect (REDIR-7). */
export const REDIRECTS_TAG = "redirects";
/** How often the redirects are reread, for changes another process made: CMS_REDIRECTS_REREAD_MS, or 60 seconds. */
export const REDIRECTS_REREAD_MS = Number(process.env.CMS_REDIRECTS_REREAD_MS ?? 60_000);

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
export const mediaLibrary = (cms: Cms, dir: string, storage: AssetStorage = fileStorage({ dir, baseUrl: MEDIA_ROUTE })): AssetLibrary => createAssetLibrary({ cms, storage, transformer: sharpTransformer() });

/** The site's uploaded files where the environment keeps them: the folder, or the Blob store when one is set (BLOB-1). */
export const openMediaLibrary = async (cms: Cms, dir: string): Promise<AssetLibrary> => mediaLibrary(cms, dir, await openStorage("media", { dir, baseUrl: MEDIA_ROUTE }));

const MEDIA_ROUTE = "/media";

/**
 * BLOB-2: CMS_MEDIA_URL is the public address the media are read from, the store's or a CDN's in front of it; pages and
 * the editor link there. The sizes `cms media sizes` has stored for every image are linked there too (BLOB-3).
 */
export async function addressMediaFromEnv(db: Db, env: Record<string, string | undefined> = process.env): Promise<void> {
  const base = env.CMS_MEDIA_URL?.replace(/\/$/, "");
  if (!base) return setMediaAddress(undefined);
  const widths = (await readMeta<number[]>(db, SIZES_META).catch(() => undefined)) ?? [];
  setMediaAddress({ base, route: MEDIA_ROUTE, widths });
}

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
  let startup: SiteStartup = { state: "starting" };
  const started = (async () => {
    const db = await options.openDb();
    if (options.throwaway) await migrate(db, options.config, options.migrations);
    const known = options.migrations.map((migration) => migration.id);
    await awaitMigrations(() => migrationStatus(db, options.config, options.migrations), known, (pending) => {
      if (startup.state !== "behind") console.warn(`The database lacks migrations this build has: ${pending.join(", ")}. Run "cms migrate"; the site starts once it has.`);
      startup = { state: "behind", pending };
    });
    // Every server process on this database hears every publish, so none keeps serving a page that changed.
    const cms = createCms({ config: options.config, db, migrations: options.migrations, shareInvalidations: !options.throwaway, ...(options.sources ? { sources: options.sources } : {}) });
    const assets = await openMediaLibrary(cms, options.mediaDir);
    await addressMediaFromEnv(db);
    // Publishing or unpublishing an entry drops every cached page that was built from it, directly or through references.
    cms.onInvalidate((event) => void (event.reason === "everything" ? pageCache.clear() : pageCache.invalidate(event.tags)));
    // Each process sends what waits for the CDN, as its rate allows (PURGE-2). Nothing when no target is set.
    if (cms.purges.targets.length > 0 && !options.throwaway) cms.purges.start();
    if (options.throwaway) {
      await options.seed?.(cms, assets);
      await ensureRegions(cms, options.config);
    }
    // A stored page at an address a code page answers would never be shown, so the site doesn't start (ROUTE-2).
    const clashes = await codePageClashes(db, cms);
    if (clashes.length > 0) throw new Error(`Pages are stored at addresses the site's code pages answer, where they would never be shown. Move or delete them: ${clashes.join("; ")}.`);
    startScheduler(cms, options.schedulerMs ?? Number(process.env.CMS_SCHEDULER_MS ?? 30_000));
    // A change to the redirects, here or in another process, or a page that moved, drops every cached page once.
    const redirectEnds = createRedirectMap(() => cms.redirects.ends(), { everyMs: REDIRECTS_REREAD_MS, onChange: () => void pageCache.invalidate([REDIRECTS_TAG]) });
    cms.onRedirectsChange(() => void redirectEnds.refresh());
    cms.onInvalidate(() => void redirectEnds.refresh());
    await redirectEnds.ready;
    startup = { state: "ready" };
    return { cms, assets, redirectEnds };
  })();
  started.catch(() => (startup = { state: "failed" }));
  const read = queryUrlParams(options.config);
  return (holder.__cmsSite = {
    cms: started.then((site) => site.cms),
    assets: started.then((site) => site.assets),
    redirectEnds: started.then((site) => site.redirectEnds),
    pageCache,
    startup: () => startup,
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
