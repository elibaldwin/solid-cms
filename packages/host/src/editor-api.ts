import { ASSET_TYPE, FRAGMENT_TYPE, MAX_PAGE_SIZE, diffEntry, labelField, summaryOf, fragmentRoots, labelOf, regionOfFragment, type Change, instantiateTemplate, isRef, isValidationError, regionInstance, regionsOf, type Block, type CmsConfig, type CmsUser, type Filter, type FilterCondition, type Issue, type ResolvedContent, type ResolvedFragment } from "@cms/core";
import type { AssetLibrary } from "@cms/core/assets";
import { createPreviewToken, summarize, type Cms, type Redirect, type StoredEntry, type Usage, type PublishBlockedError, type ReferencedError, type RestoreError } from "@cms/core/server";
import type { ChoiceQuery, ChoiceResult, DrawnSide, EntryChanges, VersionSide, AddRedirectResult, RedirectList, RedirectQuery, RedirectRow, AssetFolders, AssetQuery, AssetRow, CreateResult, DiscardedDraft, EditorApi, EditorSession, EntryQuery, EntryRow, EntryStamp, EntrySummary, ListQuery, ListResult, FragmentSummary, LoadedAsset, LoadedEntry, LoadedPage, PageSummary, SaveResult, ScheduledChange, ScheduleMark, BulkResult, UsageSummary, EntryBrief, BulkDeleteResult } from "@cms/editor";

export interface EditorApiOptions {
  config: CmsConfig;
  site: { cms: Promise<Cms>; assets: Promise<AssetLibrary> };
  /** Who the current request is from. */
  currentUser: () => CmsUser | null;
  /** Signs draft-preview links. */
  previewSecret: string;
}

/** What the editor asks of the server, except sending a file, which is a request of its own (see `uploadRoute`). */
export type ServerEditorApi = Omit<EditorApi, "uploadAsset">;

/** Turns the errors a write can be refused with into issues the editor shows. Anything else is a real failure. */
function refusal(error: unknown): { ok: false; issues: Issue[]; conflict?: true } {
  // Errors are told apart by name, not by class: a dev server can hold two copies of the module that defines them.
  if (isValidationError(error)) return { ok: false, issues: error.issues };
  if (error instanceof Error && error.name === "ConflictError") return { ok: false, conflict: true, issues: [{ path: "", message: error.message }] };
  if (error instanceof Error && error.name === "PublishBlockedError") {
    const blocked = error as PublishBlockedError;
    return { ok: false, issues: blocked.unpublished.map((ref) => ({ path: ref.path, message: "points at something that isn't published yet" })) };
  }
  if (error instanceof Error && error.name === "ReferencedError") {
    const referenced = error as ReferencedError;
    const count = new Set(referenced.usages.map((usage) => usage.id)).size;
    return { ok: false, issues: [{ path: "", message: `This is referenced by ${count === 1 ? "1 other entry" : `${count} other entries`} (see “Referenced by”). Remove it there first.` }] };
  }
  if (error instanceof Error && error.name === "RestoreError") return { ok: false, issues: (error as RestoreError).issues };
  if (error instanceof Error && error.name === "AccessDeniedError") return { ok: false, issues: [{ path: "", message: error.message }] };
  if (error instanceof Error && error.name === "FolderError") return { ok: false, issues: [{ path: "", message: error.message }] };
  throw error;
}

/**
 * The editor's server calls, over a site's Cms. A host exposes each as a server function of its own (a "use server"
 * module of one-line wrappers): anyone can call a server function directly, so each one checks the session itself,
 * and acts as the signed-in user, so the config's access rules apply to everything it does.
 */
/** TABLE-3: a list asks for a page of at most 200 rows. */
function pageOf(query: { page: number; pageSize: number }): { limit: number; offset: number } {
  if (!Number.isInteger(query.pageSize) || query.pageSize < 1 || query.pageSize > MAX_PAGE_SIZE) throw new Error(`Ask for between 1 and ${MAX_PAGE_SIZE} rows at a time.`);
  return { limit: query.pageSize, offset: (Math.max(1, Math.floor(query.page)) - 1) * query.pageSize };
}

/** What an entry is called in lists, as its type says (CHOOSE-4). Never its id. */
function entryLabel(types: CmsConfig["types"], entry: StoredEntry): string {
  return summaryOf(types.get(entry.type), entry.data).label;
}

/** The soonest change scheduled for each entry, for the lists' statuses (SCHED-2). */
async function scheduleMarks(store: Pick<Cms, "scheduled">): Promise<Map<string, ScheduleMark>> {
  const marks = new Map<string, ScheduleMark>();
  for (const item of await store.scheduled()) if (!marks.has(item.entry)) marks.set(item.entry, { action: item.action, at: item.at, error: item.error });
  return marks;
}

/** Usages as the editor lists them: each with what its entry is called. */
async function labelled(types: CmsConfig["types"], store: { get(id: string, stage?: "draft" | "published"): Promise<StoredEntry | null> }, usages: Usage[]) {
  return Promise.all(usages.map(async (usage) => ({ ...usage, label: await store.get(usage.id, "draft").then((entry) => (entry ? entryLabel(types, entry) : "Untitled")) })));
}

/** Up to this many entries using one are named, each with where in it; more are counted by type (USED-3). */
const USED_INLINE = 5;

/** What uses an entry (USED-1, USED-3), in either stage, or with `stage` only what its published content holds. */
async function usageOf(types: CmsConfig["types"], store: Pick<Cms, "usageCounts" | "whereUsed" | "get">, id: string, stage?: "published"): Promise<UsageSummary> {
  const byType = await store.usageCounts(id, stage);
  const total = byType.reduce((sum, line) => sum + line.count, 0);
  const usages = total > 0 && total <= USED_INLINE ? await labelled(types, store, (await store.whereUsed(id)).filter((usage) => !stage || usage.stage === stage)) : [];
  return { total, byType, usages };
}

const LIST_KINDS = new Set(["text", "number", "boolean", "select", "date", "datetime", "ref"]);

export function createEditorApi(options: EditorApiOptions): ServerEditorApi {
  const { config, currentUser, previewSecret } = options;
  const system = options.site.cms;
  const assets = options.site.assets;
  async function editorCms() {
    const user = currentUser();
    if (!user) throw new Error("Sign in to use the editor.");
    return (await system).as(user);
  }

  /** Who is signed in, and their own settings. */
  async function loadSession(): Promise<EditorSession> {
    const user = currentUser();
    if (!user) throw new Error("Sign in to use the editor.");
    return { user: { id: user.id, ...(user.role ? { role: user.role } : {}) }, preferences: await (await system).preferences.get(user.id) };
  }

  async function savePreference(key: string, value: string | number | boolean | object): Promise<void> {
    const user = currentUser();
    if (!user) throw new Error("Sign in to use the editor.");
    await (await system).preferences.set(user.id, key, value);
  }

  async function listPages(): Promise<PageSummary[]> {
    const store = await editorCms();
    // Titles and paths only: the pages' block trees are most of the database.
    const [lists, marks] = await Promise.all([Promise.all([...config.pages.keys()].map((type) => store.list(type, ["title", "path"]))), scheduleMarks(store)]);
    return lists
      .flat()
      .map((entry) => ({
        id: entry.id,
        type: entry.type,
        title: String(entry.data.title ?? ""),
        path: String(entry.data.path ?? ""),
        published: entry.published,
        draft: entry.stage === "draft",
        ...(marks.has(entry.id) ? { scheduled: marks.get(entry.id)! } : {}),
      }))
      .sort((a, b) => a.path.localeCompare(b.path));
  }

  /**
   * A page's content with an instance of each region its type draws after its blocks, for resolving: the preview
   * draws the regions around the page, their published blocks with their references and queries resolved (PREVIEW-1).
   */
  const withRegions = (type: string, data: Record<string, unknown>): Record<string, unknown> => {
    const drawn = config.pages.has(type) ? regionsOf(config, type) : [];
    return drawn.length === 0 ? data : { ...data, blocks: [...((data.blocks as Block[] | undefined) ?? []), ...drawn.map(regionInstance)] };
  };

  /**
   * Resolves a page's content, and puts in each region it draws that has unpublished changes as its draft: in the page
   * editor a region shows what it will be, marked unpublished (v6 section 2, row 8). Published pages and draft links
   * read only the published region (OWN-1); this is the editor's reading alone.
   */
  async function resolveForEditor(type: string, data: Record<string, unknown>, id?: string): Promise<ResolvedContent & { unpublishedRegions: string[] }> {
    const store = await editorCms();
    const content = await store.resolveContent(type, withRegions(type, data), id ? { id } : {});
    const unpublishedRegions: string[] = [];
    for (const region of config.pages.has(type) ? regionsOf(config, type) : []) {
      const entry = await store.get(region.fragment, "draft");
      if (!entry || entry.stage !== "draft") continue;
      unpublishedRegions.push(region.name);
      const own = await store.resolveContent(FRAGMENT_TYPE, entry.data, { id: region.fragment });
      Object.assign(content.fragments, own.fragments);
      content.fragments[region.fragment] = {
        id: region.fragment,
        name: String(entry.data.name ?? region.label),
        stage: "draft",
        blocks: (entry.data.blocks as Block[] | undefined) ?? [],
        params: (entry.data.params as ResolvedFragment["params"] | undefined) ?? [],
        resolved: own.resolved,
      };
    }
    return { ...content, unpublishedRegions };
  }

  async function loadPage(id: string): Promise<LoadedPage | null> {
    const store = await editorCms();
    const entry = await store.get(id, "draft");
    // A fragment is edited on the same canvas as a page: it is a block tree with a few fields too.
    if (!entry || !(config.pages.has(entry.type) || entry.type === FRAGMENT_TYPE)) return null;
    return {
      id: entry.id,
      type: entry.type,
      published: entry.published,
      draft: entry.stage === "draft",
      ...(entry.publishedAt ? { publishedAt: entry.publishedAt } : {}),
      data: entry.data,
      revision: entry.revision,
      ...(await resolveForEditor(entry.type, entry.data, entry.id)),
    };
  }

  async function entryStamp(id: string): Promise<EntryStamp | null> {
    const entry = await (await editorCms()).get(id, "draft");
    return entry ? { revision: entry.revision, published: entry.published, draft: entry.stage === "draft" } : null;
  }

  /** Every fragment, for the editor's Insert panel, with the components at its top: they decide where it may be placed. */
  async function listFragments(): Promise<FragmentSummary[]> {
    if (!config.types.has(FRAGMENT_TYPE)) return [];
    const entries = await (await editorCms()).list(FRAGMENT_TYPE);
    const all = Object.fromEntries(entries.map((entry) => [entry.id, { blocks: (entry.data.blocks as Block[] | undefined) ?? [] }]));
    return entries
      .map((entry) => ({ id: entry.id, name: String(entry.data.name ?? ""), published: entry.published, roots: fragmentRoots(all, entry.id) }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  /** The pages a fragment shows on, whether they place it themselves or place a fragment that does. */
  async function fragmentPages(id: string): Promise<PageSummary[]> {
    const store = await editorCms();
    const using = await store.entriesUsing(id);
    const pages = await Promise.all(using.filter((entry) => config.pages.has(entry.type)).map((entry) => store.get(entry.id, "draft")));
    return pages
      .filter((entry) => entry !== null)
      .map((entry) => ({ id: entry.id, type: entry.type, title: String(entry.data.title ?? ""), path: String(entry.data.path ?? ""), published: entry.published, draft: entry.stage === "draft" }))
      .sort((a, b) => a.path.localeCompare(b.path));
  }

  /** Saves a draft. With the revision it was loaded at, a save over someone else's newer one is refused. */
  async function saveDraft(id: string, data: Record<string, unknown>, revision?: string): Promise<SaveResult> {
    try {
      const cms = await editorCms();
      const saved = await cms.save(id, data, revision === undefined ? {} : { revision });
      // CHANGED-1: a draft equal to what is published isn't kept, and the editor is told so.
      return { ok: true, revision: saved, draft: await cms.hasDraft(id) };
    } catch (error) {
      return refusal(error);
    }
  }

  /** The fields a list shows as columns: those of a kind a cell can hold. Rich text, JSON and blocks are left in the database. */
  const shown = (type: string) =>
    Object.entries(config.types.get(type)?.fields ?? {})
      .filter(([, field]) => LIST_KINDS.has(field.kind) && !(isRef(field) && field.targets.includes(ASSET_TYPE)))
      .map(([name]) => name);

  /** The names of what single references in these rows point at, read a type at a time (TABLE-6). */
  async function referenceLabels(store: Pick<Cms, "dataOf">, types: readonly string[], rows: readonly { values: Record<string, unknown> }[]): Promise<Record<string, string>> {
    const targets = new Map<string, Set<string>>();
    for (const type of types) {
      for (const [name, field] of Object.entries(config.types.get(type)?.fields ?? {})) {
        if (field.kind !== "ref" || !isRef(field)) continue;
        for (const row of rows) {
          const id = row.values[name];
          if (typeof id !== "string") continue;
          for (const target of field.targets) {
            if (!targets.has(target)) targets.set(target, new Set());
            targets.get(target)!.add(id);
          }
        }
      }
    }
    const labels: Record<string, string> = {};
    await Promise.all(
      [...targets].map(async ([type, ids]) => {
        if (!config.types.has(type)) return;
        for (const [id, data] of await store.dataOf(type, [...ids], "draft")) labels[id] = summaryOf(config.types.get(type), data).label;
      }),
    );
    return labels;
  }

  async function listView(query: ListQuery): Promise<ListResult> {
    const store = await editorCms();
    // Every page, or a page type's pages, are a page list (TYPES-2): in the tree's order, searched by title and address.
    const pages = query.type === undefined || config.pages.has(query.type);
    const types = query.type === undefined ? [...config.pages.keys()] : config.types.has(query.type) ? [query.type] : [];
    const { limit, offset } = pageOf(query);
    if (types.length === 0) return { rows: [], total: 0, dropped: [] };
    // The page list reads the columns every page type has; its words are looked for in the title and the address, as before.
    const select = pages ? shown(types[0]!).filter((name) => types.every((type) => shown(type).includes(name))) : shown(types[0]!);
    const [found, marks] = await Promise.all([
      store.browse({
        types,
        pages,
        ...(query.filter ? { filter: query.filter } : {}),
        ...(query.search ? { search: query.search } : {}),
        ...(pages ? { searchFields: ["title", "path"] } : {}),
        ...(query.sort ? { sort: { column: query.sort.field, direction: query.sort.direction } } : pages ? { sort: { column: "tree" as const }, rank: true } : { rank: true }),
        ...(query.exclude ? { exclude: query.exclude } : {}),
        select,
        limit,
        offset,
      }),
      scheduleMarks(store),
    ]);
    const labels = await referenceLabels(store, types, found.rows);
    return {
      total: found.total,
      dropped: found.dropped,
      rows: found.rows.map((row) => ({ ...row, ...(marks.has(row.id) ? { scheduled: marks.get(row.id)! } : {}) })),
      ...(Object.keys(labels).length > 0 ? { labels } : {}),
    };
  }

  async function chooseEntries(query: ChoiceQuery): Promise<ChoiceResult> {
    const store = await editorCms();
    const { limit, offset } = pageOf(query);
    const types = [...new Set(query.types)].filter((type) => config.types.has(type));
    if (types.length === 0) return { rows: [], total: 0 };
    const defs = types.map((type) => config.types.get(type)!);
    const pages = types.every((type) => config.pages.has(type));
    const texts = [...new Set(defs.flatMap((def) => Object.entries(def.fields).filter(([, field]) => field.kind === "text").map(([name]) => name)))];
    const named = [...new Set(defs.flatMap((def) => [labelField(def), def.summary?.detail].filter((name) => name !== undefined)))];
    const label = types.length === 1 ? labelField(defs[0]!) : undefined;
    // Pages in the tree's order, as their list has them; one type by its name; several by id. A layout region's fragment is
    // the layout's, never content to point at (LAYOUT-1).
    const found = await store.browse({
      types,
      ...(query.search?.trim() ? { search: query.search } : {}),
      ...(pages ? { searchFields: [...named, "path"] } : {}),
      ...(pages ? { sort: { column: "tree" as const } } : label ? { sort: { column: label, direction: "asc" as const } } : {}),
      ...(types.includes(FRAGMENT_TYPE) ? { exclude: [...config.regions.values()].map((region) => region.fragment) } : {}),
      select: texts,
      limit,
      offset,
    });
    const marks = await scheduleMarks(store);
    return {
      total: found.total,
      rows: found.rows.map((row) => {
        const { label: name, detail } = summaryOf(config.types.get(row.type), row.values);
        const path = config.pages.has(row.type) && typeof row.values.path === "string" ? row.values.path : undefined;
        return {
          id: row.id,
          type: row.type,
          label: name,
          ...(detail !== undefined ? { detail } : {}),
          ...(path !== undefined ? { path } : {}),
          published: row.published,
          draft: row.draft,
          updatedAt: row.updatedAt,
          ...(marks.has(row.id) ? { scheduled: marks.get(row.id)! } : {}),
        };
      }),
    };
  }

  async function listEntries(type: string, query: EntryQuery): Promise<{ rows: EntryRow[]; total: number }> {
    const store = await editorCms();
    const def = config.types.get(type);
    const { limit, offset } = pageOf(query);
    if (!def) return { rows: [], total: 0 };
    const textFields = Object.entries(def.fields).filter(([, field]) => field.kind === "text").map(([name]) => name);
    const parts = [
      ...(query.search && textFields.length > 0 ? [{ $or: textFields.map((name) => ({ [name]: { contains: query.search! } })) }] : []),
      ...(query.exclude ?? []).map((id) => ({ id: { ne: id } })),
    ];
    const where = parts.length === 0 ? {} : parts.length === 1 ? parts[0]! : { $and: parts };
    const select = Object.fromEntries(Object.entries(def.fields).filter(([, field]) => !isRef(field) && field.kind !== "blocks").map(([name]) => [name, true as const]));
    const [found, total] = await Promise.all([
      store.find(type, {
        stage: "draft",
        where,
        select,
        orderBy: query.sort ? { [query.sort.field]: query.sort.direction } : {},
        limit,
        offset,
      }),
      store.count(type, { stage: "draft", where }),
    ]);
    const [status, marks] = await Promise.all([store.status(type, found.map((row) => row.id)), scheduleMarks(store)]);
    return {
      total,
      rows: found.map(({ id, type: _type, ...values }) => ({ id, values, published: status[id]?.published ?? false, draft: status[id]?.draft ?? false, ...(marks.has(id) ? { scheduled: marks.get(id)! } : {}) })),
    };
  }

  async function loadEntry(id: string): Promise<LoadedEntry | null> {
    const store = await editorCms();
    const entry = await store.get(id, "draft");
    if (!entry) return null;
    const [usage, versions, imported] = await Promise.all([usageOf(config.types, store, id), store.versions(id), store.imported(id)]);
    return { id, type: entry.type, published: entry.published, draft: entry.stage === "draft", ...(entry.publishedAt ? { publishedAt: entry.publishedAt } : {}), data: entry.data, revision: entry.revision, ...(entry.updatedAt ? { updatedAt: entry.updatedAt } : {}), usage, versions, ...(imported ? { imported } : {}) };
  }

  async function createEntry(type: string, data: Record<string, unknown>): Promise<CreateResult> {
    try {
      return { ok: true, id: await (await editorCms()).create(type, data) };
    } catch (error) {
      return refusal(error);
    }
  }

  async function deleteEntry(id: string): Promise<SaveResult> {
    try {
      await (await editorCms()).delete(id);
      return { ok: true };
    } catch (error) {
      return refusal(error);
    }
  }

  async function loadVersion(id: string, version: number) {
    return (await editorCms()).version(id, version);
  }

  /**
   * What changed between two versions of an entry, from what is stored: the published side is the published version's
   * own content, never the public site's page. With `draw`, a page's or fragment's two sides as the preview draws them.
   */
  async function entryChanges(id: string, compare: { from?: VersionSide; to?: VersionSide; draw?: boolean } = {}): Promise<EntryChanges | null> {
    const store = await editorCms();
    const latest = await store.get(id, "draft");
    if (!latest) return null;
    const published = latest.published ? await store.get(id, "published") : null;
    const read = async (side: VersionSide): Promise<Record<string, unknown> | null> =>
      side === "draft" ? latest.data : side === "published" ? (published?.data ?? null) : await store.version(id, side);
    const [before, after] = await Promise.all([read(compare.from ?? "published"), read(compare.to ?? "draft")]);
    const type = latest.type;
    const region = type === FRAGMENT_TYPE ? regionOfFragment(config, id) : undefined;
    const noun = region ? region.label.toLowerCase() : type === FRAGMENT_TYPE ? "fragment" : config.pages.has(type) ? "page" : "entry";
    const changes = diffEntry(config, type, before ?? {}, after ?? {}, { noun });

    // The pictures and entries the list names.
    const assetIds = new Set<string>();
    const entryIds = new Set<string>();
    const note = (change: Change) => {
      const fields = change.kind === "field" ? [change] : change.kind === "changed" ? change.fields : [];
      for (const { change: value } of fields) {
        if (value.kind === "image") for (const side of [value.before, value.after]) if (side?.asset) assetIds.add(side.asset);
        if (value.kind === "entries") for (const each of [...value.before, ...value.after]) entryIds.add(each);
      }
    };
    changes.forEach(note);
    const found = await Promise.all([...assetIds, ...entryIds].map((each) => store.get(each, "draft").catch(() => null)));
    const byId = new Map(found.filter((entry) => entry !== null).map((entry) => [entry.id, entry]));
    const assets: EntryChanges["assets"] = {};
    for (const each of assetIds) {
      const data = byId.get(each)?.data;
      if (data && typeof data.url === "string") assets[each] = { url: data.url, name: String(data.filename || data.alt || data.url) };
    }
    const entries: EntryChanges["entries"] = {};
    for (const each of entryIds) {
      const entry = byId.get(each);
      if (entry) entries[each] = entryLabel(config.types, entry);
    }

    const drawable = config.pages.has(type) || type === FRAGMENT_TYPE;
    const draw = async (side: VersionSide, data: Record<string, unknown> | null): Promise<DrawnSide | null> => {
      if (!data) return null;
      // The draft is drawn as the editor draws it, its regions' drafts in it; any other version with what is published.
      const content = side === "draft" ? await resolveForEditor(type, data, id) : await store.resolveContent(type, withRegions(type, data), { id });
      const { blocks, ...fields } = data;
      return { doc: { type, fields, blocks: (blocks as Block[] | undefined) ?? [] }, resolved: content.resolved, fragments: content.fragments };
    };
    const drawn = compare.draw && drawable ? { before: await draw(compare.from ?? "published", before), after: await draw(compare.to ?? "draft", after) } : undefined;
    const typeDef = config.types.get(type);
    return {
      type,
      title: String(latest.data.title ?? latest.data.name ?? labelOf(typeDef, type)),
      noun,
      changes,
      assets,
      entries,
      versions: await store.versions(id),
      published: latest.published,
      ...(drawn ? { drawn } : {}),
    };
  }

  async function restoreVersion(id: string, version: number): Promise<SaveResult & { replaced?: number }> {
    try {
      const store = await editorCms();
      const replaced = await store.restore(id, version);
      return { ok: true, revision: (await store.get(id))?.revision, ...(replaced === null ? {} : { replaced }) };
    } catch (error) {
      return refusal(error);
    }
  }

  async function publishEntry(id: string, data: Record<string, unknown>, revision?: string): Promise<SaveResult> {
    // The save can go through and the publish still be refused: the editor then needs the saved revision.
    let saved: string | undefined;
    try {
      const store = await editorCms();
      saved = await store.save(id, data, revision === undefined ? {} : { revision });
      await store.publish(id);
      return { ok: true, revision: (await store.get(id))?.revision };
    } catch (error) {
      return { ...refusal(error), ...(saved === undefined ? {} : { revision: saved }) };
    }
  }

  async function unpublishEntry(id: string): Promise<SaveResult> {
    try {
      const store = await editorCms();
      await store.unpublish(id);
      return { ok: true, revision: (await store.get(id))?.revision };
    } catch (error) {
      return refusal(error);
    }
  }

  async function discardDraft(id: string): Promise<DiscardedDraft | null> {
    const discarded = await (await editorCms()).discard(id);
    return discarded ? { version: discarded.version, schedules: discarded.schedules.map((item) => ({ action: item.action, at: item.at })) } : null;
  }

  /** The discarded draft back as the draft, and its scheduled publishes back on the list. */
  async function undoDiscard(id: string, discarded: DiscardedDraft): Promise<SaveResult> {
    try {
      const store = await editorCms();
      await store.restore(id, discarded.version);
      // Someone who may not publish the entry gets the draft back, but not a scheduled publish: they couldn't have made one.
      for (const item of discarded.schedules) await store.schedule(id, item.action, item.at).catch((error: unknown) => {
        if (!(error instanceof Error && error.name === "AccessDeniedError")) throw error;
      });
      return { ok: true, revision: (await store.get(id))?.revision };
    } catch (error) {
      return refusal(error);
    }
  }

  async function previewLink(id: string): Promise<string> {
    const entry = await (await editorCms()).get(id, "draft");
    const path = String(entry?.data.path ?? "/");
    return `${path}?preview=${createPreviewToken(previewSecret, path)}`;
  }

  async function searchEntries(types: string[], query: string): Promise<EntrySummary[]> {
    const store = await editorCms();
    const known = types.filter((type) => config.types.has(type));
    return (await Promise.all(known.map((type) => store.search(type, query)))).flat();
  }

  /** The entries a reference field holds, summed up as a search lists them, however many there are of their type. */
  async function summarizeEntries(ids: string[]): Promise<EntrySummary[]> {
    const store = await editorCms();
    const entries = await Promise.all(ids.map((id) => store.get(id, "draft")));
    return entries
      .filter((entry) => entry !== null)
      .map((entry) => {
        const fields = config.types.get(entry.type)?.fields ?? {};
        const texts = Object.keys(fields).filter((name) => fields[name]?.kind === "text" && entry.data[name] !== undefined);
        return summarize(config.types.get(entry.type), { ...entry, data: Object.fromEntries(texts.map((name) => [name, entry.data[name]])) });
      });
  }

  async function resolveContent(type: string, data: Record<string, unknown>, id?: string): Promise<ResolvedContent> {
    return resolveForEditor(type, data, id);
  }

  /** The fields an asset row carries to the library. */
  const ASSET_ROW = ["url", "mime", "filename", "alt", "width", "height", "size", "folder", "credit", "license", "focalX", "focalY", "storageKey"];

  async function listAssets(query: AssetQuery): Promise<{ rows: AssetRow[]; total: number; dropped: string[] }> {
    const store = await editorCms();
    const { limit, offset } = pageOf(query);
    const accepted = (query.accept ?? "").split(",").map((each) => each.trim()).filter(Boolean);
    const any = (items: FilterCondition[]): Filter => ({ match: "any", items });
    // Where it looks and what kind of file it takes hold whatever the person filters by.
    const also: Filter = {
      match: "all",
      items: [
        ...(query.folder ? [{ column: "folder", op: "is" as const, value: query.folder }] : []),
        ...(query.unfiled ? [{ column: "folder", op: "empty" as const }] : []),
        ...(query.under ? [any([{ column: "folder", op: "is", value: query.under }, { column: "folder", op: "startsWith", value: `${query.under}/` }])] : []),
        ...(query.names && query.names.length > 0 ? [any(query.names.map((word) => ({ column: "filename", op: "contains", value: word })))] : []),
        // A list as a file input takes it: exact types, and "image/*" for every type that starts with "image/".
        ...(accepted.length > 0 ? [any(accepted.map((each) => (each.endsWith("/*") ? { column: "mime", op: "startsWith", value: each.slice(0, -1) } : { column: "mime", op: "is", value: each })))] : []),
      ],
    };
    const found = await store.browse({
      types: ["asset"],
      ...(query.filter ? { filter: query.filter } : {}),
      also,
      ...(query.search ? { search: query.search, searchFields: ["filename", "alt", "credit", "folder"] } : {}),
      sort: query.sort ? { column: query.sort.field, direction: query.sort.direction } : { column: "filename", direction: "asc" },
      // RANK-3: a file whose name or alt text has a word starting with the search before one holding it inside a word.
      ...(query.sort ? {} : { rank: true }),
      select: ASSET_ROW,
      limit,
      offset,
    });
    const rows = found.rows.map((row) => ({ id: row.id, ...row.values }) as unknown as AssetRow);
    if (query.withUse) {
      const counts = await Promise.all(rows.map((row) => store.usageCounts(row.id)));
      rows.forEach((row, index) => (row.uses = counts[index]!.reduce((sum, line) => sum + line.count, 0)));
    }
    return { rows, total: found.total, dropped: found.dropped };
  }

  async function assetFolders(): Promise<string[]> {
    await editorCms();
    return (await assets).folders();
  }

  async function assetFolderTree(): Promise<AssetFolders> {
    await editorCms();
    return (await assets).folderTree();
  }

  /** A change to the library's folders, as the signed-in person. */
  async function folderChange<T extends object>(work: (library: AssetLibrary, user: CmsUser) => Promise<T>): Promise<({ ok: true } & T) | { ok: false; issues: Issue[] }> {
    const user = currentUser();
    if (!user) throw new Error("Sign in to use the editor.");
    try {
      return { ok: true, ...(await work(await assets, user)) };
    } catch (error) {
      return refusal(error);
    }
  }
  const makeAssetFolder = (path: string) => folderChange(async (library) => ({ path: await library.makeFolder(path) }));
  const moveAssets = (ids: string[], folder: string) => folderChange(async (library, user) => (await library.moveAssets(ids, folder, { user }), {}));
  const moveAssetFolder = (from: string, to: string) => folderChange(async (library, user) => (await library.moveFolder(from, to, { user }), {}));
  const removeAssetFolder = (path: string) => folderChange(async (library) => (await library.removeFolder(path), {}));

  async function loadAsset(id: string): Promise<LoadedAsset | null> {
    const store = await editorCms();
    const entry = await store.get(id, "draft");
    if (!entry || entry.type !== "asset") return null;
    return { asset: { id, ...entry.data } as AssetRow, usage: await usageOf(config.types, store, id) };
  }

  async function choicesFrom(ids: string[], field: string): Promise<string[]> {
    const store = await editorCms();
    const found = await Promise.all([...new Set(ids)].map((id) => store.get(id, "draft")));
    const values = new Set<string>();
    for (const entry of found) {
      const held = entry?.data[field];
      for (const each of Array.isArray(held) ? held : [held]) if (typeof each === "string" && each.trim() !== "") values.add(each);
    }
    return [...values];
  }

  async function describeEntries(ids: string[]): Promise<EntryBrief[]> {
    const store = await editorCms();
    const found = await Promise.all(ids.map((id) => store.get(id, "draft")));
    return found.flatMap((entry) => (entry ? [{ id: entry.id, type: entry.type, label: entryLabel(config.types, entry), published: entry.published }] : []));
  }

  async function deleteEntries(ids: string[]): Promise<BulkDeleteResult> {
    const store = await editorCms();
    const briefs = new Map((await describeEntries([...new Set(ids)])).map((brief) => [brief.id, brief]));
    const deleted: string[] = [];
    const failed: BulkDeleteResult["failed"] = [];
    // Each pass deletes what nothing outside the deleted uses, so one used only by others in the batch goes after them.
    let pending = [...briefs.keys()];
    for (;;) {
      const used: string[] = [];
      for (const id of pending) {
        try {
          await store.delete(id);
          deleted.push(id);
        } catch (error) {
          if (error instanceof Error && error.name === "ReferencedError") used.push(id);
          else failed.push({ ...briefs.get(id)!, message: error instanceof Error ? error.message : String(error) });
        }
      }
      if (used.length === 0 || used.length === pending.length) {
        pending = used;
        break;
      }
      pending = used;
    }
    const kept = await Promise.all(pending.map(async (id) => ({ ...briefs.get(id)!, usage: await usageOf(config.types, store, id) })));
    return { deleted, kept, failed };
  }

  async function usageSummary(id: string, stage?: "published"): Promise<UsageSummary> {
    return usageOf(config.types, await editorCms(), id, stage);
  }

  async function updateAsset(id: string, values: Record<string, unknown>): Promise<SaveResult> {
    const user = currentUser();
    if (!user) throw new Error("Sign in to use the editor.");
    try {
      await (await assets).update(id, values, { user });
      return { ok: true };
    } catch (error) {
      return refusal(error);
    }
  }

  async function deleteAsset(id: string): Promise<SaveResult> {
    const user = currentUser();
    if (!user) throw new Error("Sign in to use the editor.");
    try {
      await (await assets).remove(id, { user });
      return { ok: true };
    } catch (error) {
      return refusal(error);
    }
  }

  async function deleteAssets(ids: string[]): Promise<BulkDeleteResult> {
    const user = currentUser();
    if (!user) throw new Error("Sign in to use the editor.");
    const store = await editorCms();
    const library = await assets;
    const briefs = await describeEntries([...new Set(ids)]);
    const deleted: string[] = [];
    const kept: BulkDeleteResult["kept"] = [];
    const failed: BulkDeleteResult["failed"] = [];
    for (const brief of briefs) {
      try {
        await library.remove(brief.id, { user });
        deleted.push(brief.id);
      } catch (error) {
        if (error instanceof Error && error.name === "ReferencedError") kept.push({ ...brief, usage: await usageOf(config.types, store, brief.id) });
        else failed.push({ ...brief, message: error instanceof Error ? error.message : String(error) });
      }
    }
    return { deleted, kept, failed };
  }

  async function createPage(type: string, data: Record<string, unknown>, template?: string): Promise<CreateResult> {
    const def = config.pages.get(type);
    if (!def) return { ok: false, issues: [{ path: "", message: `"${type}" is not a page type` }] };
    const start = template ? def.templates.find((candidate) => candidate.name === template) : undefined;
    try {
      return { ok: true, id: await (await editorCms()).create(type, { ...data, blocks: start ? instantiateTemplate(start) : [] }) };
    } catch (error) {
      return refusal(error);
    }
  }

  async function duplicateEntry(id: string, values?: Record<string, unknown>): Promise<CreateResult> {
    try {
      return { ok: true, id: await (await editorCms()).duplicate(id, values ? { values } : {}) };
    } catch (error) {
      return refusal(error);
    }
  }

  async function scheduleChange(id: string, action: "publish" | "unpublish", at: string): Promise<SaveResult> {
    try {
      if (Number.isNaN(Date.parse(at))) return { ok: false, issues: [{ path: "at", message: "is not a date and time" }] };
      await (await editorCms()).schedule(id, action, at);
      return { ok: true };
    } catch (error) {
      return refusal(error);
    }
  }

  async function unscheduleChange(scheduleId: string): Promise<SaveResult> {
    try {
      await (await editorCms()).unschedule(scheduleId);
      return { ok: true };
    } catch (error) {
      return refusal(error);
    }
  }

  async function rescheduleChange(scheduleId: string, action: "publish" | "unpublish", at: string): Promise<SaveResult> {
    try {
      if (Number.isNaN(Date.parse(at))) return { ok: false, issues: [{ path: "at", message: "is not a date and time" }] };
      await (await editorCms()).reschedule(scheduleId, at, action);
      return { ok: true };
    } catch (error) {
      return refusal(error);
    }
  }

  async function runScheduledNow(scheduleId: string): Promise<SaveResult> {
    try {
      const done = await (await editorCms()).runNow(scheduleId);
      return done.ok ? { ok: true } : { ok: false, issues: [{ path: "", message: done.error ?? "Something went wrong." }] };
    } catch (error) {
      return refusal(error);
    }
  }

  async function listScheduled(entry?: string): Promise<ScheduledChange[]> {
    const store = await editorCms();
    const items = await store.scheduled(entry ? { entry } : {});
    return Promise.all(
      items.map(async (item) => {
        const stored = await store.get(item.entry);
        return { id: item.id, entry: item.entry, type: item.type, label: stored ? entryLabel(config.types, stored) : "Untitled", page: config.pages.has(item.type), action: item.action, at: item.at, error: item.error };
      }),
    );
  }

  /** One change to several entries, each on its own: one that is refused doesn't stop the rest. */
  async function eachEntry(ids: string[], change: (store: Awaited<ReturnType<typeof editorCms>>, id: string) => Promise<unknown>): Promise<BulkResult> {
    const store = await editorCms();
    const result: BulkResult = { done: [], failed: [] };
    for (const id of ids) {
      try {
        await change(store, id);
        result.done.push(id);
      } catch (error) {
        result.failed.push({ id, message: refusal(error).issues.map((issue) => `${issue.path ? `${issue.path}: ` : ""}${issue.message}`).join("; ") });
      }
    }
    return result;
  }

  /** Redirects with what the pages they lead to are called. */
  async function redirectRows(store: Awaited<ReturnType<typeof editorCms>>, found: Redirect[]): Promise<RedirectRow[]> {
    const labels = new Map<string, string>();
    for (const id of new Set(found.map((row) => row.target).filter((id) => id !== null))) {
      labels.set(id, await store.get(id, "draft").then((entry) => (entry ? entryLabel(config.types, entry) : "Untitled"), () => "Untitled"));
    }
    return found.map((row) => ({
      path: row.path,
      to: row.to,
      ...(row.target ? { page: { id: row.target, label: labels.get(row.target) ?? "Untitled" } } : {}),
      ...(row.url ? { url: row.url } : {}),
      madeBy: row.madeBy,
      createdBy: row.createdBy,
      createdAt: row.createdAt,
    }));
  }

  async function listRedirects(query?: string | RedirectQuery | null): Promise<RedirectList> {
    const store = await editorCms();
    if (query && typeof query === "object") {
      const { limit, offset } = pageOf(query);
      const [found, canChange] = await Promise.all([
        store.redirects.page({ ...(query.search ? { search: query.search } : {}), ...(query.sort ? { sort: { column: query.sort.field, direction: query.sort.direction } } : {}), limit, offset }),
        store.redirects.mayChange(),
      ]);
      return { rows: await redirectRows(store, found.rows), canChange, total: found.total };
    }
    const [found, canChange] = await Promise.all([store.redirects.list(query ? { search: query } : {}), store.redirects.mayChange()]);
    return { rows: await redirectRows(store, found), canChange };
  }

  async function pageRedirects(id: string): Promise<RedirectList> {
    const store = await editorCms();
    const [found, canChange] = await Promise.all([store.redirects.leadingTo(id), store.redirects.mayChange()]);
    return { rows: await redirectRows(store, found), canChange };
  }

  async function addRedirect(from: string, to: string | { page: string }): Promise<AddRedirectResult> {
    try {
      const store = await editorCms();
      const added = await store.redirects.add(from, to);
      return added.ok ? { ok: true, redirect: (await redirectRows(store, [added.redirect]))[0]! } : { ok: false, issues: [{ path: "", message: added.problem }] };
    } catch (error) {
      return refusal(error);
    }
  }

  async function editRedirect(path: string, from: string, to: string | { page: string }): Promise<AddRedirectResult> {
    try {
      const store = await editorCms();
      const edited = await store.redirects.edit(path, from, to);
      return edited.ok ? { ok: true, redirect: (await redirectRows(store, [edited.redirect]))[0]! } : { ok: false, issues: [{ path: "", message: edited.problem }] };
    } catch (error) {
      return refusal(error);
    }
  }

  async function removeRedirect(path: string): Promise<SaveResult> {
    try {
      await (await editorCms()).redirects.remove(path);
      return { ok: true };
    } catch (error) {
      return refusal(error);
    }
  }

  const publishEntries = (ids: string[]) => eachEntry(ids, (store, id) => store.publish(id));
  const unpublishEntries = (ids: string[]) => eachEntry(ids, (store, id) => store.unpublish(id));

  const calls: ServerEditorApi = { choicesFrom, describeEntries, deleteEntries, usageSummary, listView, chooseEntries, publishEntries, unpublishEntries, scheduleChange, unscheduleChange, rescheduleChange, runScheduledNow, undoDiscard, listScheduled, loadSession, savePreference, listPages, loadPage, entryStamp, listFragments, fragmentPages, saveDraft, listEntries, loadEntry, createEntry, deleteEntry, loadVersion, entryChanges, restoreVersion, publishEntry, unpublishEntry, discardDraft, previewLink, searchEntries, summarizeEntries, resolveContent, listAssets, assetFolders, assetFolderTree, makeAssetFolder, moveAssets, moveAssetFolder, removeAssetFolder, loadAsset, updateAsset, deleteAsset, deleteAssets, createPage, duplicateEntry, listRedirects, pageRedirects, addRedirect, editRedirect, removeRedirect };
  // ACCESS-2: before anything else a call does, there must be a session. Each call also acts as its user.
  return Object.fromEntries(
    Object.entries(calls).map(([name, call]) => [
      name,
      (...args: unknown[]) => {
        if (!currentUser()) return Promise.reject(new Error("Sign in to use the editor."));
        return (call as (...given: unknown[]) => Promise<unknown>)(...args);
      },
    ]),
  ) as unknown as ServerEditorApi;
}
