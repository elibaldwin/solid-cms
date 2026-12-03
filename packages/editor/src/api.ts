import type { Block, Change, Filter, Issue, ResolvedContent, ResolvedFragment, ResolvedRefs } from "@cms/core";

/** An entry as pickers and lists show it. */
export interface EntrySummary {
  id: string;
  type: string;
  label: string;
  detail?: string;
  image?: string;
  published: boolean;
}

/** The soonest change scheduled for an entry, as its status shows it (SCHED-2). */
export interface ScheduleMark {
  action: "publish" | "unpublish";
  at: string;
  /** Set when it came due and couldn't be done. */
  error: string | null;
}

export interface PageSummary {
  id: string;
  type: string;
  title: string;
  path: string;
  published: boolean;
  /** True when there are saved changes that aren't published. */
  draft: boolean;
  scheduled?: ScheduleMark;
}

export interface LoadedPage {
  id: string;
  type: string;
  published: boolean;
  /** True when there are saved changes that aren't published. */
  draft: boolean;
  /** When it was last published, if it is. */
  publishedAt?: string;
  /** Stored field values, references as ids. */
  data: Record<string, unknown>;
  /** What the draft was at when loaded. Saves send it back, so one over someone else's newer save is refused. */
  revision?: string;
  resolved: ResolvedRefs;
  /** The fragments the content uses, at any depth, as saved. A layout region's is its draft, when it has one (v6 section 2, row 8). */
  fragments: Record<string, ResolvedFragment>;
  /** The layout regions drawn around the page that have unpublished changes, by name. */
  unpublishedRegions?: string[];
}

/** A fragment as the Insert panel lists it. `roots` are the components at its top, which decide where it may go. */
export interface FragmentSummary {
  id: string;
  name: string;
  published: boolean;
  roots: string[];
}

export interface EntryQuery {
  /** Matches entries with this text in any text field. */
  search?: string;
  sort?: { field: string; direction: "asc" | "desc" };
  /** Entries to leave out, by id: the fragments list shows the regions' fragments apart, first. */
  exclude?: string[];
  page: number;
  pageSize: number;
}

/** What the entry picker asks for: the types to look in, the words to look for, and the page (CHOOSE-2). */
export interface ChoiceQuery {
  types: string[];
  search?: string;
  page: number;
  pageSize: number;
}

/** An entry as the picker lists it: its name and second line (CHOOSE-4), its address if it's a page, when it last changed and its status. */
export interface EntryChoice extends EntrySummary {
  path?: string;
  updatedAt: string;
  draft: boolean;
  scheduled?: ScheduleMark;
}

export interface ChoiceResult {
  rows: EntryChoice[];
  total: number;
}

export interface EntryRow {
  id: string;
  published: boolean;
  draft: boolean;
  scheduled?: ScheduleMark;
  /** The entry's plain field values, as its draft has them. */
  values: Record<string, unknown>;
}

/**
 * One view of a list (FILTER-3, FILTER-4): a type's entries, or every page without a type. The sort's field is a column's
 * name; a page list unsorted is in its tree's order.
 */
export interface ListQuery extends EntryQuery {
  type?: string;
  filter?: Filter;
}
export interface ListRow extends EntryRow {
  type: string;
  updatedAt: string;
  publishedAt?: string;
  /** In the tree's order, how many listed pages this one sits under. */
  depth?: number;
}

/** A page of a list, how many match in all, and the conditions it couldn't apply (a field since removed). */
export interface ListResult {
  rows: ListRow[];
  total: number;
  dropped: string[];
  /** The names of the entries a reference column's values point at, by id (TABLE-6). */
  labels?: Record<string, string>;
}

export interface LoadedEntry {
  id: string;
  type: string;
  published: boolean;
  draft: boolean;
  publishedAt?: string;
  /** When it last changed (SMALL-7). */
  updatedAt?: string;
  data: Record<string, unknown>;
  revision?: string;
  /** What uses this entry (USED-1, USED-3). */
  usage: UsageSummary;
  /** Every version, oldest first: what the import published (version 0), those published, and the drafts a discard or a restore replaced. */
  versions: { version: number; createdAt: string; kind: "published" | "discarded" | "replaced" | "imported"; importedAt?: string }[];
  /** For an entry the import made (HIST-3): when its published content last changed, when it was imported, and whether no version holds it yet. */
  imported?: { changedAt: string; importedAt: string; unrecorded: boolean };
}

/** Which version a comparison reads: what is published, the draft, or one from the history (DIFF-7). */
export type VersionSide = "published" | "draft" | number;
/** One side of a comparison, as the preview draws it. */
export interface DrawnSide {
  doc: { type: string; fields: Record<string, unknown>; blocks: Block[] };
  resolved: ResolvedRefs;
  fragments: Record<string, ResolvedFragment>;
}
/** What changed between two versions of an entry (DIFF-1 to DIFF-7), read from what is stored. */
export interface EntryChanges {
  type: string;
  title: string;
  /** What its blocks are in, as the list says where one sits: "page", "fragment", "header". */
  noun: string;
  changes: Change[];
  /** The pictures and entries the changes name, by id: how the list shows them. */
  assets: Record<string, { url: string; name: string }>;
  entries: Record<string, string>;
  versions: LoadedEntry["versions"];
  /** Whether there is a published version to compare with. */
  published: boolean;
  /** With `draw`, for a page or fragment: both sides. A side that doesn't exist, such as what was never published, is null. */
  drawn?: { before: DrawnSide | null; after: DrawnSide | null };
}

/** What a discard took away (UNDO-2): the draft, kept as a version, and the scheduled publishes removed with it. */
export interface DiscardedDraft {
  version: number;
  schedules: { action: "publish"; at: string }[];
}

/** An asset as the library shows it: the entry's id and its fields. */
export interface AssetRow {
  id: string;
  url: string;
  mime?: string;
  filename?: string;
  alt?: string;
  width?: number;
  height?: number;
  size?: number;
  folder?: string;
  credit?: string;
  license?: string;
  focalX?: number;
  focalY?: number;
  storageKey?: string;
  /** How many entries use it, when the query asked (ASSET-9). */
  uses?: number;
}

export interface AssetQuery {
  /** Matches the file name, alt text, credit or folder. */
  search?: string;
  /** Those filed directly in this folder. */
  folder?: string;
  /** Those in no folder. */
  unfiled?: boolean;
  /** A folder and every folder in it (INPUT-3). */
  under?: string;
  /** Files whose name holds one of these words, in any case (INPUT-4). */
  names?: readonly string[];
  /** Limits the list to one kind of file, as a file input's `accept` does: "image/*". */
  accept?: string;
  /** The person's conditions, as the other lists take them (ASSET-8). */
  filter?: Filter;
  /** A field or a column: "filename", "size", "$createdAt". By file name unless set. */
  sort?: { field: string; direction: "asc" | "desc" };
  /** Counts what uses each one (ASSET-9). */
  withUse?: boolean;
  page: number;
  pageSize: number;
}

/** Every folder, with how many assets are filed directly in each, and how many are in none (ASSET-1). */
export interface AssetFolders {
  folders: { path: string; assets: number }[];
  unfiled: number;
  total: number;
}

export interface LoadedAsset {
  asset: AssetRow;
  usage: UsageSummary;
}

export interface EntryBrief {
  id: string;
  type: string;
  label: string;
  published: boolean;
}

export interface BulkDeleteResult {
  deleted: string[];
  /** Left because something uses them. */
  kept: (EntryBrief & { usage: UsageSummary })[];
  /** Left for another reason, which `message` says. */
  failed: (EntryBrief & { message: string })[];
}

/** One place an entry is used: the entry using it, by what it is called, and where in it. */
export interface Usage {
  id: string;
  type: string;
  stage: string;
  path: string;
  label: string;
}

/**
 * What uses an entry (USED-1, USED-3): how many entries, and how many of each type. When five or fewer use it, `usages`
 * names each place; otherwise it is empty.
 */
export interface UsageSummary {
  total: number;
  byType: { type: string; count: number }[];
  usages: Usage[];
}

export interface EntryStamp {
  revision: string;
  published: boolean;
  /** Saved changes that aren't published. */
  draft: boolean;
}

/** A change that went through carries the entry's new revision; one refused because someone else saved first says so. */
/** A publish or unpublish waiting for its time, with what the editor needs to show it. */
export interface ScheduledChange {
  id: string;
  entry: string;
  type: string;
  /** The entry's title or name, for lists. */
  label: string;
  /** Where the entry is edited: a page's canvas or a form. */
  page: boolean;
  action: "publish" | "unpublish";
  at: string;
  error: string | null;
}

/** A redirect as the editor lists it (REDIR-2): from a path, to a page or an address. */
export interface RedirectRow {
  path: string;
  /** Where it leads now. Null when it leads to a page that isn't published. */
  to: string | null;
  /** The page it leads to, which it follows when the page moves. */
  page?: { id: string; label: string };
  /** The address it leads to, as registered: another site, or a path with a query. */
  url?: string;
  /** "move" for one a page left when it moved, "import" for one from a file. */
  madeBy: "person" | "import" | "move";
  createdBy: string | null;
  createdAt: string;
}

/** Redirects, and whether the signed-in user may add and remove them (the right to publish). */
export interface RedirectList {
  rows: RedirectRow[];
  canChange: boolean;
  /** How many match in all, when a page of them was asked for. */
  total?: number;
}

/** A page of redirects, searched and sorted by the server (TABLE-3). */
export interface RedirectQuery {
  search?: string;
  sort?: { field: "path" | "to" | "madeBy" | "createdAt"; direction: "asc" | "desc" };
  page: number;
  pageSize: number;
}

export type AddRedirectResult = { ok: true; redirect: RedirectRow } | { ok: false; issues: Issue[] };

/** What a change to several entries did: those it was done to, and those it wasn't, with why. */
export interface BulkResult {
  done: string[];
  failed: { id: string; message: string }[];
}

export type SaveResult = { ok: true; revision?: string; /** After a save: whether a draft that differs from the published version is kept (CHANGED-1). */ draft?: boolean } | { ok: false; issues: Issue[]; conflict?: true; revision?: string };
export type CreateResult = { ok: true; id: string } | { ok: false; issues: Issue[] };

/** The server calls the editor makes. The host implements them as server functions over its Cms instance. */
/** Who is signed in, and what they have chosen for themselves. */
export interface EditorSession {
  user: { id: string; role?: string };
  /** By key: "theme" is "light", "dark" or "system". */
  preferences: Record<string, unknown>;
}

export interface EditorApi {
  loadSession(): Promise<EditorSession>;
  /** Stores one of the signed-in user's own settings. */
  savePreference(key: string, value: string | number | boolean | object): Promise<void>;
  listPages(): Promise<PageSummary[]>;
  loadPage(id: string): Promise<LoadedPage | null>;
  /** What changes when anyone saves, publishes or unpublishes the entry (KEEP-2); null once it is deleted. */
  entryStamp(id: string): Promise<EntryStamp | null>;
  /** Entries of a structured type, filtered, sorted and paged, with the total that match. */
  listEntries(type: string, query: EntryQuery): Promise<{ rows: EntryRow[]; total: number }>;
  /** The one list's query: filtered, searched, counted, sorted and paged by the server (FILTER-3). */
  listView(query: ListQuery): Promise<ListResult>;
  /** A page of the entries a picker offers (CHOOSE-2): of the types asked for, searched and paged on the server. */
  chooseEntries(query: ChoiceQuery): Promise<ChoiceResult>;
  loadEntry(id: string): Promise<LoadedEntry | null>;
  createEntry(type: string, data: Record<string, unknown>): Promise<CreateResult>;
  /** The values a field of these entries holds, each once, in the order met: a choice's options from others' entries (INPUT-1). */
  choicesFrom(ids: string[], field: string): Promise<string[]>;
  /** Each entry's name, type and whether it is published, as a bulk delete's warning names them (BULK-2). */
  describeEntries(ids: string[]): Promise<EntryBrief[]>;
  /**
   * Deletes entries as deleting each one would (BULK-3). One used only by others being deleted goes once they have;
   * one something else uses is kept and said, with what uses it.
   */
  deleteEntries(ids: string[]): Promise<BulkDeleteResult>;
  /** What uses an entry; with "published", only what published content holds, which keeps it from being unpublished. */
  usageSummary(id: string, stage?: "published"): Promise<UsageSummary>;
  /** A new page of a page type: its fields, and the blocks of one of the type's templates if one is named. */
  createPage(type: string, data: Record<string, unknown>, template?: string): Promise<CreateResult>;
  /** A draft copy of an entry or a page. A page's copy gets an address beside the original's. */
  /** A copy as a new draft; a set-once field takes the value given, else is empty (LOCK-3). */
  duplicateEntry(id: string, values?: Record<string, unknown>): Promise<CreateResult>;
  /** With the revision the draft was loaded at, refused (`conflict`) if someone else has saved since. */
  saveDraft(id: string, data: Record<string, unknown>, revision?: string): Promise<SaveResult>;
  /** Saves the data, then publishes it. Refused, with reasons, if it points at unpublished entries. */
  publishEntry(id: string, data: Record<string, unknown>, revision?: string): Promise<SaveResult>;
  /** Refused, with where it is used, if published content references the entry. */
  unpublishEntry(id: string): Promise<SaveResult>;
  /** Publishes the saved drafts of several entries; any that can't be published are listed with why. */
  publishEntries(ids: string[]): Promise<BulkResult>;
  /** Unpublishes several entries; any that can't be are listed with why. */
  unpublishEntries(ids: string[]): Promise<BulkResult>;
  /** Refused, with where it is used, if anything references the entry. */
  deleteEntry(id: string): Promise<SaveResult>;
  /** Throws away the saved draft, back to what is published, keeping it as a version. Null when there was none. */
  discardDraft(id: string): Promise<DiscardedDraft | null>;
  /** Brings a discarded draft back, and the scheduled publishes removed with it. */
  undoDiscard(id: string, discarded: DiscardedDraft): Promise<SaveResult>;
  /** One published version's data, upgraded to the current schema. */
  loadVersion(id: string, version: number): Promise<Record<string, unknown> | null>;
  /** What changed from one version to another: by default from what is published to the draft. */
  entryChanges(id: string, compare?: { from?: VersionSide; to?: VersionSide; draw?: boolean }): Promise<EntryChanges | null>;
  /** Makes an old version the draft. Refused, with reasons, if it can't be made valid. `replaced` is the version the draft it replaced was kept as. */
  restoreVersion(id: string, version: number): Promise<SaveResult & { replaced?: number }>;
  /** A link to the page's real URL that shows its draft, valid for a limited time. */
  previewLink(id: string): Promise<string>;
  /** Publishes or unpublishes the entry at a set time (ISO 8601). Needs the right to publish it. */
  scheduleChange(id: string, action: "publish" | "unpublish", at: string): Promise<SaveResult>;
  /** Takes a scheduled change off the list. */
  unscheduleChange(scheduleId: string): Promise<SaveResult>;
  /** Moves a scheduled change to another time, or makes it the other change. */
  rescheduleChange(scheduleId: string, action: "publish" | "unpublish", at: string): Promise<SaveResult>;
  /** Does a scheduled change now, or tries a failed one again. Refused, with why, if it can't be done. */
  runScheduledNow(scheduleId: string): Promise<SaveResult>;
  /** Scheduled changes, soonest first: one entry's, or every entry's. */
  listScheduled(entry?: string): Promise<ScheduledChange[]>;
  /** What unsaved content's references and queries resolve to, and the fragments it uses. */
  /** `id` is the entry's, for queries that read it ("the stories in this section"). */
  /** With, for a page, the regions around it that have unpublished changes (REGION-3). */
  resolveContent(type: string, data: Record<string, unknown>, id?: string): Promise<ResolvedContent & { unpublishedRegions?: string[] }>;
  /** Every fragment that could be placed. Empty for a site without the fragment type. */
  listFragments(): Promise<FragmentSummary[]>;
  /** The pages a fragment shows on, directly or through another fragment. */
  fragmentPages(id: string): Promise<PageSummary[]>;
  /** Entries of one or more types whose label matches the query, for the reference picker. */
  searchEntries(types: string[], query: string): Promise<EntrySummary[]>;
  /** The entries with these ids, as a search lists them. */
  summarizeEntries(ids: string[]): Promise<EntrySummary[]>;
  listAssets(query: AssetQuery): Promise<{ rows: AssetRow[]; total: number; dropped: string[] }>;
  /** Every folder by its path: those made on their own and those assets are filed under. */
  assetFolders(): Promise<string[]>;
  /** The folders with their counts, for the tree (ASSET-1). */
  assetFolderTree(): Promise<AssetFolders>;
  /** Makes an empty folder (ASSET-10). */
  makeAssetFolder(path: string): Promise<SaveResult & { path?: string }>;
  /** Files assets under a folder, "" for none (ASSET-5). */
  moveAssets(ids: string[], folder: string): Promise<SaveResult>;
  /** Renames or moves a folder with what is in it (ASSET-6). */
  moveAssetFolder(from: string, to: string): Promise<SaveResult>;
  /** Removes an empty folder; refused, saying what it holds, otherwise. */
  removeAssetFolder(path: string): Promise<SaveResult>;
  loadAsset(id: string): Promise<LoadedAsset | null>;
  /** Stores a file as a new asset. The host decides how the file travels: the editor itself makes no requests. */
  uploadAsset(file: File, options?: { folder?: string }): Promise<CreateResult>;
  /** Changes an asset's alt text, credit, license, folder or focal point. */
  updateAsset(id: string, values: Record<string, unknown>): Promise<SaveResult>;
  /** Refused, with where it is used, while anything references the asset. */
  deleteAsset(id: string): Promise<SaveResult>;
  /** Deletes several assets with their stored files (SEL-3). One something refers to is kept and said, with what refers to it. */
  deleteAssets(ids: string[]): Promise<BulkDeleteResult>;
  /** Every redirect, by path; with a search, those whose path or destination contain it. */
  listRedirects(query?: string | RedirectQuery): Promise<RedirectList>;
  /** The other addresses that lead to a page. */
  pageRedirects(id: string): Promise<RedirectList>;
  /** Registers a redirect from a path to a page's or another address, or to a page by id. Refused, with why, when it can't work. */
  addRedirect(from: string, to: string | { page: string }): Promise<AddRedirectResult>;
  /** Changes a redirect's address or destination by adding's rules (REDIR-8). */
  editRedirect(path: string, from: string, to: string | { page: string }): Promise<AddRedirectResult>;
  removeRedirect(path: string): Promise<SaveResult>;
}
