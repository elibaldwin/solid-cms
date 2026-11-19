import { affectedBy, type InvalidationEvent, type InvalidationListener } from "./cache/invalidation";
import type { Db } from "./db/types";
import { createFinder, type Finder } from "./fetch/find";
import { createPageFetcher, type PageFetcher } from "./fetch/page";
import type { Migration } from "./migrate/runner";
import type { CmsConfig } from "./schema/config";
import { createStore, type Store } from "./storage/store";

export interface Cms extends Store, PageFetcher, Finder {
  readonly config: CmsConfig;
  readonly db: Db;
  /** Registers a listener for publish and unpublish. Returns a function that removes it. */
  onInvalidate(listener: InvalidationListener): () => void;
}

/** The server-side API of the CMS: storage, fetching and invalidation over one database. */
export function createCms(options: {
  config: CmsConfig;
  db: Db;
  onInvalidate?: InvalidationListener[];
  /** The host's migration files. Needed to restore versions written before a migration. */
  migrations?: readonly Migration[];
}): Cms {
  const { config, db } = options;
  const store = createStore(config, db, options.migrations);
  const listeners = new Set<InvalidationListener>(options.onInvalidate);

  async function emit(event: InvalidationEvent): Promise<void> {
    await Promise.all([...listeners].map((listener) => listener(event)));
  }

  return {
    ...store,
    ...createPageFetcher(config, db),
    ...createFinder(config, db),
    config,
    db,
    onInvalidate(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async publish(id) {
      const changed = await store.publish(id);
      if (changed) await emit({ reason: "publish", entry: id, tags: await affectedBy(db, id, config.maxDepth) });
      return changed;
    },
    async unpublish(id) {
      const tags = await affectedBy(db, id, config.maxDepth);
      await store.unpublish(id);
      await emit({ reason: "unpublish", entry: id, tags });
    },
  };
}

export { affectedBy, webhook, type InvalidationEvent, type InvalidationListener } from "./cache/invalidation";
export { cacheTagHeaders, createTaggedCache, type TaggedCache } from "./cache/tags";
export { planPageFetch, planRefResolve, type GlobalSelect } from "./fetch/plan";
export { planFind, type Condition, type Direction, type FindOptions, type Finder, type OrderBy, type Where } from "./fetch/find";
export type { FetchedPage, PageFetcher, PageResult } from "./fetch/page";
export {
  NotFoundError,
  PublishBlockedError,
  ReferencedError,
  RestoreError,
  summarize,
  type EntrySummary,
  type Store,
  type StoredEntry,
  type Usage,
  type VersionInfo,
} from "./storage/store";
export { tableName, type Stage } from "./storage/names";
export { createPreviewToken, verifyPreviewToken } from "./preview-token";
