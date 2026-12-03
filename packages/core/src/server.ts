import { createPurgeQueue, type PurgeQueue } from "./cache/purge";
import { type InvalidationEvent, type InvalidationListener } from "./cache/invalidation";
import { addressTag, viewTags } from "./cache/deps";
import { changedListTags, keysBefore } from "./cache/lists";
import { codePageFor } from "./schema/code-pages";
import type { Db } from "./db/types";
import { quote, tableName } from "./schema/names";
import { createFinder, type Finder, type LooseFindOptions } from "./fetch/find";
import { createBrowser, type Browser } from "./fetch/browse";
import type { ExternalSources } from "./fetch/external";
import { createPageFetcher, type PageFetcher } from "./fetch/page";
import type { Migration } from "./migrate/runner";
import { FRAGMENT_TYPE, type Block } from "./schema/blocks";
import { regionBlock, regionOfFragment, regionShapeProblem, type AccessRules, type CmsConfig, type CmsUser, type TypeHooks } from "./schema/config";
import { ValidationError } from "./content/validate";
import { fixedIssues } from "./content/fixed";
import { createPreferences, type Preferences } from "./storage/prefs";
import { createRedirects, type Redirects } from "./storage/redirects";
import { createScheduleStore, type ScheduleApi, type Scheduled } from "./storage/schedule";
import { NotFoundError, createStore, type Store } from "./storage/store";
import type { Stage } from "./schema/names";
import { styleRuleIssues } from "./style/sections";

/** The name redirects' access rules go under, beside the content types': its `publish` rule says who may change them. */
const REDIRECT_RULES = "redirects";

/** Redirects as a user may change them: like publishing, by the `publish` rule of `access.redirects`, or else of `*`. */
interface UserRedirects extends Redirects {
  /** Whether this user may add, change and remove redirects. */
  mayChange(): Promise<boolean>;
}

interface CmsApi extends Store, PageFetcher, Finder, Browser, ScheduleApi {
  /** Where published pages used to be, and the addresses people registered (REDIR-1). */
  readonly redirects: UserRedirects;
}

export interface Cms extends CmsApi {
  readonly config: CmsConfig;
  readonly db: Db;
  /** Each editor user's own settings. Not content: no drafts, versions or access rules. */
  readonly preferences: Preferences;
  /** Registers a listener for publish and unpublish. Returns a function that removes it. */
  onInvalidate(listener: InvalidationListener): () => void;
  /** Registers a listener called once after each change to the redirects made in this process (a whole import is one). */
  onRedirectsChange(listener: () => void): () => void;
  /** The tags waiting to be purged at the site's CDN, and what sends them (PURGE-2). Empty when no target is set. */
  readonly purges: PurgeQueue;
  /** Purges every page, here and at the CDN, as a deploy does (PURGE-3). */
  purgeEverything(): Promise<void>;
  /** Resolves once other processes' invalidations are being heard (at once, unless `shareInvalidations` is on). */
  readonly listening: Promise<void>;
  /**
   * Does every scheduled change whose time has come, soonest first, as the system: published or unpublished like any
   * other, with the same invalidation. One that fails stays on the list with the reason. The host calls this on a timer.
   */
  runScheduled(now?: Date): Promise<(Scheduled & { ok: boolean })[]>;
  /**
   * The same API on behalf of a user (or of an anonymous visitor, with null): the config's access rules
   * are enforced and hooks are told who is acting. The object this is called on acts as the system and skips the rules.
   */
  as(user: CmsUser | null): CmsApi;
}

/** The Postgres channel invalidations are shared on, between processes using one database. */
const INVALIDATION_CHANNEL = "cms_invalidate";

/** Splits tags into lists whose JSON stays well under NOTIFY's 8000-byte payload. */
function chunkTags(tags: readonly string[]): string[][] {
  const chunks: string[][] = [[]];
  let size = 0;
  for (const tag of tags) {
    if (size + tag.length + 3 > 6000 && chunks.at(-1)!.length > 0) {
      chunks.push([]);
      size = 0;
    }
    chunks.at(-1)!.push(tag);
    size += tag.length + 3;
  }
  return chunks;
}

/** Thrown when an access rule refuses an action. */
/** A region's fragment is part of the layout (LAYOUT-1): it can be changed, never deleted. */
export class RegionFragmentError extends Error {
  override readonly name = "RegionFragmentError";
  constructor(
    readonly id: string,
    readonly region: string,
  ) {
    super(`"${id}" holds the ${region}, which every page draws. It can be changed, but not deleted.`);
  }
}

/**
 * Makes each layout region's fragment that isn't there yet, named by its region and published (LAYOUT-1): a component
 * region's with its one block at its fields' defaults (REGION-1), a block region's empty. Returns the ids it made.
 */
export async function ensureRegions(cms: Pick<Cms, "get" | "create" | "publish" | "find">, config: CmsConfig): Promise<string[]> {
  const made: string[] = [];
  for (const region of config.regions.values()) {
    if (await cms.get(region.fragment)) continue;
    const props = region.component && region.initial ? await region.initial({ find: (type, options) => cms.find(type, options as never) as Promise<Record<string, unknown>[]> }) : {};
    await cms.create(FRAGMENT_TYPE, { name: region.label, blocks: region.component ? [regionBlock(region, props)] : [], params: [] }, { id: region.fragment });
    await cms.publish(region.fragment);
    made.push(region.fragment);
  }
  return made;
}

export class AccessDeniedError extends Error {
  override readonly name = "AccessDeniedError";
  constructor(
    readonly action: keyof AccessRules,
    readonly type: string,
    readonly id?: string,
  ) {
    super(`Not allowed to ${action} ${type}${id ? ` "${id}"` : ""}.`);
  }
}

/** The server-side API of the CMS: storage, fetching and invalidation over one database. */
/** SCHED-6: a time that has passed isn't scheduled. A minute's grace, for a clock a little behind the server's. */
const notPast = (at: Date) => {
  if (!Number.isNaN(at.getTime()) && at.getTime() < Date.now() - 60_000) throw new ValidationError([{ path: "at", message: "Pick a time in the future." }]);
};

export function createCms(options: {
  config: CmsConfig;
  db: Db;
  onInvalidate?: InvalidationListener[];
  /** The host's migration files. Needed to restore versions written before a migration. */
  migrations?: readonly Migration[];
  /** The systems `f.external` fields refer into, by source name: each resolves the ids a page holds, once per page. */
  sources?: ExternalSources;
  /**
   * Shares invalidation with every other process using this database, through Postgres `NOTIFY`: a publish in one
   * server drops the cached pages of all of them. Listeners hear the other processes' events as their own.
   */
  shareInvalidations?: boolean;
}): Cms {
  const { config, db } = options;
  // The code page that answers an address now (ROUTE-2): one whose `found` finds nothing there doesn't.
  const codeAt = async (path: string) => {
    const code = codePageFor(config.codePages, path);
    if (!code || (code.def.found && !(await reads.fetchPage(path)).page?.head)) return undefined;
    return code.def;
  };
  const store = createStore(config, db, options.migrations, codeAt);
  const reads = { ...createPageFetcher(config, db, options.sources), ...createFinder(config, db), ...createBrowser(config, db) };
  const listeners = new Set<InvalidationListener>(options.onInvalidate);
  const schedule = createScheduleStore(db);
  const redirectListeners = new Set<() => void>();
  const redirects = createRedirects(
    config,
    db,
    async (paths) => {
      for (const listener of redirectListeners) listener();
      // What the addresses answer changed: a cached redirect or "not found" there goes (PURGE-3).
      await emit({ reason: "redirect", entry: "", tags: paths.map(addressTag) });
    },
    codeAt,
  );
  // Other processes' invalidations, as NOTIFY payloads tagged with the process they came from.
  const origin = crypto.randomUUID();
  const sharing = options.shareInvalidations && db.listen;
  const listening: Promise<void> = sharing
    ? db.listen!(INVALIDATION_CHANNEL, (payload) => {
        const message = JSON.parse(payload) as { origin: string; event: InvalidationEvent };
        if (message.origin !== origin) for (const listener of listeners) void listener(message.event);
      }).then(
        () => undefined,
        // Closing the database while it connects, say. This process still invalidates its own pages.
        (error: unknown) => console.warn("Other processes' invalidations won't be heard:", error instanceof Error ? error.message : error),
      )
    : Promise.resolve();

  const purges = createPurgeQueue(db, config.purgeTargets());
  /** Tells this process's listeners, queues the tags for the CDN (or one "everything"), and tells the other processes. */
  async function emit(event: InvalidationEvent, how: { everything?: boolean } = {}): Promise<void> {
    await Promise.all([...listeners].map((listener) => listener(event)));
    await (how.everything ? purges.addEverything() : purges.add(event.tags));
    if (!sharing) return;
    // A notification carries at most 8000 bytes, so a long list of tags goes in several.
    for (const tags of chunkTags(event.tags)) await db.query("select pg_notify($1, $2)", [INVALIDATION_CHANNEL, JSON.stringify({ origin, event: { ...event, tags } })]);
  }
  /**
   * What a change to one entry purges: its views that read what changed (DEPS-1), and the lists it could join or leave or
   * whose fields it changed (DEPS-2). `keys` is what `keysBefore` read before the change.
   */
  async function changeTags(id: string, type: string, before: Record<string, unknown> | null, after: Record<string, unknown> | null, keys?: Map<string, string[]>): Promise<string[]> {
    const changes = [{ id, type, before, after }];
    return [...new Set([...(await viewTags(config, db, changes)), ...(await changedListTags(config, db, changes, keys))])];
  }
  async function after<K extends "afterSave" | "afterPublish" | "afterUnpublish">(hook: K, type: string, context: Parameters<NonNullable<TypeHooks[K]>>[0]) {
    for (const hooks of config.hooksFor(type)) await (hooks[hook] as ((context: unknown) => unknown) | undefined)?.(context);
  }

  function api(user: CmsUser | null, enforce: boolean): CmsApi {
    const allow = async (action: keyof AccessRules, type: string, id?: string, data?: Record<string, unknown>) => {
      if (!enforce) return;
      for (const rules of config.accessFor(type)) {
        if (rules[action] && !(await rules[action]({ user, type, ...(id ? { id } : {}), ...(data ? { data } : {}) }))) throw new AccessDeniedError(action, type, id);
      }
    };
    const readRuled = (type: string) => enforce && config.accessFor(type).some((rules) => rules.read !== undefined);
    /**
     * ACCESS-1: of these entries, the ones the user may read, each decided on its own stored data at the stage read.
     * Lists, searches, finds and counts are filtered by it; a type with no read rule costs nothing.
     */
    const readable = async (type: string, ids: readonly string[], stage: Stage): Promise<Set<string>> => {
      if (!readRuled(type)) return new Set(ids);
      const data = await store.dataOf(type, ids, stage);
      const allowed = new Set<string>();
      for (const id of ids) {
        const entry = data.get(id);
        if (entry && (await allow("read", type, id, entry).then(() => true, () => false))) allowed.add(id);
      }
      return allowed;
    };
    /** A read of content as a stage has it: drafts are for those who may edit the entry, too. */
    const allowStage = async (type: string, id: string, stage: Stage | undefined) => {
      // A page read is one round trip: rules that have nothing to say cost nothing.
      if (!enforce || !config.accessFor(type).some((rules) => rules.read !== undefined || (stage === "draft" && rules.update !== undefined))) return;
      const data = (await store.dataOf(type, [id], stage ?? "published")).get(id);
      await allow("read", type, id, data);
      if (stage === "draft") await allow("update", type, id, data);
    };
    /** Checks a rule against an existing entry. A missing entry is left for the store to report. */
    const allowEntry = async (action: keyof AccessRules, id: string) => {
      const entry = await store.get(id);
      if (entry) await allow(action, entry.type, id, entry.data);
      return entry;
    };
    const nameOf = (type: { name: string } | string) => (typeof type === "string" ? type : type.name);
    /** Refuses style values this user may not set. What was already stored is not theirs to answer for. */
    const checkStyles = (type: string, data: Record<string, unknown>, stored: Record<string, unknown> | undefined) => {
      if (!enforce || !Array.isArray(data.blocks)) return;
      const before = Array.isArray(stored?.blocks) ? (stored.blocks as Block[]) : [];
      const issues = styleRuleIssues(data.blocks as Block[], before, (block) => config.stylesFor({ user, type, component: block.type }));
      if (issues.length > 0) throw new ValidationError(issues);
    };
    /** A person's write can't give a system field or change a fixed one (LOCK-1, LOCK-2). */
    const checkFixed = (type: string, data: Record<string, unknown>, stored: Record<string, unknown> | undefined) => {
      const def = config.types.get(type);
      if (!enforce || !def) return;
      const issues = fixedIssues(def.fields, data, stored);
      if (issues.length > 0) throw new ValidationError(issues);
    };
    /** A component region's fragment keeps its one block (REGION-1). */
    const checkRegionShape = (id: string, data: Record<string, unknown>) => {
      const problem = "blocks" in data ? regionShapeProblem(regionOfFragment(config, id), data.blocks) : undefined;
      if (problem) throw new ValidationError([{ path: "blocks", message: problem }]);
    };

    const mayChange = () => allow("publish", REDIRECT_RULES).then(() => true, () => false);
    const changeRedirects = () => allow("publish", REDIRECT_RULES);
    const userRedirects: UserRedirects = {
      ...redirects,
      mayChange,
      async add(from, to, options = {}) {
        await changeRedirects();
        return redirects.add(from, to, { ...options, user: enforce ? (user?.id ?? null) : (options.user ?? null) });
      },
      async edit(path, from, to) {
        await changeRedirects();
        return redirects.edit(path, from, to);
      },
      async remove(path) {
        await changeRedirects();
        return redirects.remove(path);
      },
      async importLines(lines, options = {}) {
        await changeRedirects();
        return redirects.importLines(lines, { user: enforce ? (user?.id ?? null) : (options.user ?? null) });
      },
    };

    return {
      ...store,
      ...reads,
      redirects: userRedirects,
      async create(type, data, createOptions = {}) {
        await allow("create", type, undefined, data);
        checkStyles(type, data, undefined);
        checkFixed(type, data, undefined);
        if (createOptions.id !== undefined) checkRegionShape(createOptions.id, data);
        const id = await store.create(type, data, { ...createOptions, user });
        await after("afterSave", type, { type, id, data, user });
        return id;
      },
      async save(id, data, options = {}) {
        const entry = await allowEntry("update", id);
        if (entry) {
          const stored = (await store.get(id, "draft"))?.data;
          checkStyles(entry.type, data, stored);
          checkFixed(entry.type, data, stored ?? {});
        }
        checkRegionShape(id, data);
        const revision = await store.save(id, data, { user, ...(options.revision === undefined ? {} : { revision: options.revision }) });
        if (entry) await after("afterSave", entry.type, { type: entry.type, id, data, user });
        return revision;
      },
      async publish(id) {
        const entry = await allowEntry("publish", id);
        const before = entry ? ((await store.get(id, "published"))?.data ?? null) : null;
        const keys = entry ? await keysBefore(config, db, [{ id, type: entry.type }]) : undefined;
        const changed = await store.publish(id);
        if (changed) {
          const now = entry ? ((await store.get(id, "published"))?.data ?? null) : null;
          if (entry) await emit({ reason: "publish", entry: id, tags: await changeTags(id, entry.type, before, now, keys) });
          if (entry) await after("afterPublish", entry.type, { type: entry.type, id, user });
        }
        return changed;
      },
      async unpublish(id) {
        const entry = await allowEntry("publish", id);
        const tags = entry ? await changeTags(id, entry.type, (await store.get(id, "published"))?.data ?? null, null, await keysBefore(config, db, [{ id, type: entry.type }])) : [id];
        await store.unpublish(id);
        await emit({ reason: "unpublish", entry: id, tags });
        if (entry) await after("afterUnpublish", entry.type, { type: entry.type, id, user });
      },
      async delete(id) {
        const region = regionOfFragment(config, id);
        if (region) throw new RegionFragmentError(id, region.label);
        const entry = await allowEntry("update", id);
        // Nothing references an entry that can be deleted, but its own page and the lists it was in were built from it.
        const published = entry ? await store.get(id, "published") : null;
        const tags = published ? await changeTags(id, published.type, published.data, null, await keysBefore(config, db, [{ id, type: published.type }])) : [];
        await store.delete(id);
        if (published) await emit({ reason: "delete", entry: id, tags });
      },
      async duplicate(id, duplicateOptions = {}) {
        const entry = await allowEntry("read", id);
        if (entry) await allow("create", entry.type, undefined, entry.data);
        const copy = await store.duplicate(id, { ...duplicateOptions, user });
        if (entry) await after("afterSave", entry.type, { type: entry.type, id: copy, data: (await store.get(copy))?.data ?? {}, user });
        return copy;
      },
      async discard(id) {
        await allowEntry("update", id);
        return store.discard(id);
      },
      // An import is the system's: it writes past every access rule, so no user may run one.
      async importEntries(entries, importOptions) {
        if (enforce) throw new AccessDeniedError("create", "import");
        const result = await store.importEntries(entries, importOptions);
        // Its tags, unless whoever runs it asks for one full purge in their place (PURGE-2).
        if (result.tags.length > 0) await emit({ reason: "import", entry: "", tags: result.tags }, { everything: importOptions?.purge === "everything" });
        return result;
      },
      async removeEntries(ids, removeOptions) {
        if (enforce) throw new AccessDeniedError("update", "import");
        const result = await store.removeEntries(ids);
        if (result.removed.length > 0) await emit({ reason: "import", entry: "", tags: result.removed }, { everything: removeOptions?.purge === "everything" });
        return result;
      },
      async importedEntries(source) {
        if (enforce) throw new AccessDeniedError("read", "import");
        return store.importedEntries(source);
      },
      async restore(id, version) {
        await allowEntry("update", id);
        return store.restore(id, version);
      },
      async get(id, stage) {
        const entry = await store.get(id, stage);
        if (entry) await allow("read", entry.type, id, entry.data);
        return entry;
      },
      async list(type, fields) {
        const entries = await store.list(type, fields);
        const allowed = await readable(type, entries.map((entry) => entry.id), "draft");
        return entries.filter((entry) => allowed.has(entry.id));
      },
      async search(type, query, limit = 50) {
        if (!readRuled(type)) return store.search(type, query, limit);
        const found = await store.search(type, query, Number.MAX_SAFE_INTEGER);
        const allowed = await readable(type, found.map((entry) => entry.id), "draft");
        return found.filter((entry) => allowed.has(entry.id)).slice(0, limit);
      },
      async status(type, ids) {
        const allowed = await readable(type, ids, "draft");
        return store.status(type, ids.filter((id) => allowed.has(id)));
      },
      async fetchPage(path, fetchOptions) {
        const result = await reads.fetchPage(path, fetchOptions);
        if (result.page && !result.page.head) await allowStage(result.page.type, result.page.id, fetchOptions?.stage);
        return result as never;
      },
      async resolveRefs(type, data, resolveOptions) {
        await allow("read", type, resolveOptions?.id, data);
        if (resolveOptions?.stage === "draft") await allow("update", type, resolveOptions.id, data);
        return reads.resolveRefs(type, data, resolveOptions);
      },
      async resolveContent(type, data, resolveOptions) {
        await allow("read", type, resolveOptions?.id, data);
        if (resolveOptions?.stage === "draft") await allow("update", type, resolveOptions.id, data);
        return reads.resolveContent(type, data, resolveOptions);
      },
      async whereUsed(id) {
        await allowEntry("read", id);
        return store.whereUsed(id);
      },
      async usageCounts(id, stage) {
        await allowEntry("read", id);
        return store.usageCounts(id, stage);
      },
      async entriesUsing(id) {
        await allowEntry("read", id);
        return store.entriesUsing(id);
      },
      async versions(id) {
        await allowEntry("read", id);
        return store.versions(id);
      },
      async imported(id) {
        await allowEntry("read", id);
        return store.imported(id);
      },
      async version(id, version) {
        await allowEntry("read", id);
        return store.version(id, version);
      },
      async schedule(id, action, at) {
        const entry = await allowEntry("publish", id);
        if (!entry) throw new Error(`No entry "${id}" to schedule.`);
        const when = at instanceof Date ? at : new Date(at);
        notPast(when);
        return schedule.add(id, action, when, user?.id ?? null);
      },
      async unschedule(scheduleId) {
        const item = await schedule.get(scheduleId);
        if (!item) return;
        await allowEntry("publish", item.entry);
        await schedule.remove(scheduleId);
      },
      async reschedule(scheduleId, at, action) {
        const item = await schedule.get(scheduleId);
        if (!item) throw new NotFoundError(`No scheduled change "${scheduleId}".`);
        await allowEntry("publish", item.entry);
        const when = at instanceof Date ? at : new Date(at);
        notPast(when);
        await schedule.move(scheduleId, action ?? item.action, when);
      },
      async runNow(scheduleId) {
        const item = await schedule.get(scheduleId);
        if (!item) throw new NotFoundError(`No scheduled change "${scheduleId}".`);
        await allowEntry("publish", item.entry);
        const now = new Date();
        if (item.error) await schedule.retry(scheduleId);
        // Claimed as the scheduler claims it, so the two never both do it.
        if (!(await schedule.claim(scheduleId, now))) return { ok: false, error: "This is already in progress." };
        try {
          const acting = api(user, enforce);
          if (item.action === "publish") await acting.publish(item.entry);
          else await acting.unpublish(item.entry);
          await schedule.remove(scheduleId);
          return { ok: true, error: null };
        } catch (error) {
          const reason = error instanceof Error ? error.message : String(error);
          await schedule.fail(scheduleId, reason);
          return { ok: false, error: reason };
        }
      },
      async scheduled(scheduledOptions = {}) {
        const items = await schedule.list(scheduledOptions.entry);
        if (!enforce) return items;
        // Only what this user could read.
        const readable = await Promise.all(items.map((item) => allow("read", item.type, item.entry).then(() => true, () => false)));
        return items.filter((_item, index) => readable[index]);
      },
      find: (async (type: { name: string } | string, findOptions: LooseFindOptions = {}) => {
        const name = nameOf(type);
        if (!readRuled(name)) return reads.find(name, findOptions);
        // Every match, in order, filtered by the rule; then the page asked for, read as asked.
        const { limit, offset = 0, ...matching } = findOptions;
        const ids = (await reads.find(name, { ...matching, select: {} })).map((row) => (row as { id: string }).id);
        const allowed = await readable(name, ids, findOptions.stage ?? "published");
        const page = ids.filter((id) => allowed.has(id)).slice(offset, limit === undefined ? undefined : offset + limit);
        if (page.length === 0) return [];
        const rows = await reads.find(name, { ...matching, where: { id: { in: page } } });
        return rows;
      }) as Finder["find"],
      async browse(browseOptions) {
        if (!browseOptions.types.some(readRuled)) return reads.browse(browseOptions);
        // Every match, in order, filtered by the rule; then the page asked for, read as asked.
        const all = await reads.browse({ ...browseOptions, select: [], limit: Number.MAX_SAFE_INTEGER, offset: 0 });
        const allowed = new Set<string>();
        for (const type of new Set(all.rows.map((row) => row.type))) {
          const ids = all.rows.filter((row) => row.type === type).map((row) => row.id);
          for (const id of readRuled(type) ? await readable(type, ids, "draft") : ids) allowed.add(id);
        }
        const kept = all.rows.filter((row) => allowed.has(row.id));
        const page = kept.slice(browseOptions.offset, browseOptions.offset + browseOptions.limit).map((row) => row.id);
        if (page.length === 0) return { rows: [], total: kept.length, dropped: all.dropped };
        const read = await reads.browse({ ...browseOptions, only: page, offset: 0 });
        return { ...read, total: kept.length };
      },
      count: (async (type: { name: string } | string, countOptions: Pick<LooseFindOptions, "where" | "stage" | "search"> = {}) => {
        const name = nameOf(type);
        if (!readRuled(name)) return reads.count(name, countOptions);
        const ids = (await reads.find(name, { ...countOptions, select: {} })).map((row) => (row as { id: string }).id);
        return (await readable(name, ids, countOptions.stage ?? "published")).size;
      }) as Finder["count"],
    };
  }

  return {
    ...api(null, false),
    config,
    db,
    listening,
    preferences: createPreferences(db),
    onInvalidate(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    onRedirectsChange(listener) {
      redirectListeners.add(listener);
      return () => redirectListeners.delete(listener);
    },
    purges,
    purgeEverything: () => emit({ reason: "everything", entry: "", tags: [] }, { everything: true }),
    async runScheduled(now = new Date()) {
      const system = api(null, false);
      const done: (Scheduled & { ok: boolean })[] = [];
      for (const item of await schedule.due(now)) {
        // Claimed, not removed: if this process dies before it is done, the change is still on the list (SAFE-7).
        if (!(await schedule.claim(item.id, now))) continue;
        try {
          if (item.action === "publish") await system.publish(item.entry);
          else await system.unpublish(item.entry);
          await schedule.remove(item.id);
          done.push({ ...item, ok: true });
        } catch (error) {
          const reason = error instanceof Error ? error.message : String(error);
          await schedule.fail(item.id, reason);
          done.push({ ...item, ok: false, error: reason });
        }
      }
      return done;
    },
    as: (user) => api(user, true),
  };
}

export { createTaggedCache, type TaggedCache } from "./cache/tags";
export { addressTag } from "./cache/deps";
export { explainTags, tagHeaders } from "./cache/purge";
export { cacheControl, NO_STORE } from "./cache/control";
export { type InvalidationEvent } from "./cache/invalidation";
export { createRedirectMap, type RedirectMap } from "./cache/redirect-map";
export { type GlobalSelect } from "./fetch/plan";
export { type Where } from "./fetch/find";
export type { PageResult } from "./fetch/page";
export { externalTag, type ExternalSource, type ExternalSources } from "./fetch/external";
export { ConflictError, NotFoundError, PublishBlockedError, ReferencedError, RestoreError, summarize, type ImportEntry, type StoredEntry, type Usage } from "./storage/store";
export { columnName, quote, tableName } from "./schema/names";

/** Stored pages, draft or published, at an address a code page answers, where they would never be shown (ROUTE-2). */
export async function codePageClashes(db: Db, cms: Pick<Cms, "config" | "fetchPage">): Promise<string[]> {
  const clashes: string[] = [];
  if (cms.config.codePages.size === 0) return clashes;
  for (const type of cms.config.pages.keys()) {
    const { rows } = await db.query<{ path: string }>(`select distinct path from ${quote(tableName(type))} order by path`);
    for (const { path } of rows) {
      const code = codePageFor(cms.config.codePages, path);
      if (code && (!code.def.found || (await cms.fetchPage(path)).page?.head)) clashes.push(`${path} (a page of "${type}", and the code page "${code.def.name}")`);
    }
  }
  return clashes;
}
export { parseRedirectFile, redirectPath, type Redirect } from "./storage/redirects";
export { createPreviewToken, verifyPreviewToken } from "./preview-token";
export { readSignedValue, signValue } from "./signing";
