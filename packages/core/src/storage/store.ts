import type { Db, Queryable } from "../db/types";
import { refSites, type CmsConfig, type CmsUser } from "../schema/config";
import type { TypeDef } from "../schema/types";
import { summaryOf } from "../schema/summary";
import { likeWord, searchWords } from "../schema/words";
import { ValidationError, isValidationError, validateEntry, type Issue } from "../content/validate";
import { fixedFields, fixedOf, withFixed } from "../content/fixed";
import type { CodePageDef } from "../schema/code-pages";
import { upgradeData } from "../migrate/versions";
import type { Migration } from "../migrate/runner";
import { ENTRIES, IMPORT_CHECKS, IMPORT_COLUMNS, IMPORT_REFS, MIGRATIONS, PROVENANCE, REDIRECTS, REFS, SCHEDULE, VERSIONS, decodeRow, encodeValue, literal, modelOf, placeholder, quote, tableName, type Stage } from "../schema/names";
import { viewTags, type EntryChange } from "../cache/deps";
import { changedListTags, keysBefore } from "../cache/lists";
import { PUBLISHED_AT } from "../schema/queries";
import { cloneBlock } from "../content/ops";
import { newBlockId } from "../content/templates";
import { FRAGMENT_TYPE, walkBlocks, type Block } from "../schema/blocks";
import { fragmentPlacementProblem, fragmentPlacements, fragmentRoots, fragmentsWithin, type FragmentParam } from "../content/fragments";
import { ASSET_SITE, extractRefs, type RefRow } from "../content/refs";
import { ASSET_TYPE } from "../schema/fields";
import { canonical } from "../content/canonical";
import { clearUnchangedDrafts, sameAsPublished } from "../content/unchanged";

/** The advisory lock an import holds, so that two never share the staging tables at once (SAFE-2). */
const IMPORT_LOCK = 7_240_101;
/** The namespace of the transaction locks on page paths: one per path, so that two saves can't both claim it (SAFE-8). */
const PATH_LOCK = 7_240_102;
/** The namespace of the transaction locks on a unique field's values: one per type, field and value (UNIQUE-1). */
const UNIQUE_LOCK = 7_240_103;

export interface StoredEntry {
  id: string;
  type: string;
  /** The stage the data was read from. */
  stage: Stage;
  published: boolean;
  data: Record<string, unknown>;
  /** Changes whenever the entry is saved, published or unpublished. A save can require the one it started from. */
  revision: string;
  /** When it was last published, if it is published. */
  publishedAt?: string;
  /** When it last changed: saved, published or unpublished (SMALL-7's Last changed). */
  updatedAt?: string;
}

/** An entry as pickers and lists show it. */
export interface EntrySummary {
  id: string;
  type: string;
  label: string;
  detail?: string;
  /** An image URL, for assets. */
  image?: string;
  published: boolean;
}

/** A short description of an entry: what its type says names it, and its second line (CHOOSE-4). */
export function summarize(def: TypeDef | undefined, entry: StoredEntry): EntrySummary {
  const { label, detail } = summaryOf(def, entry.data);
  const summary: EntrySummary = { id: entry.id, type: entry.type, label, published: entry.published };
  if (detail !== undefined) summary.detail = detail;
  if (entry.type === "asset" && typeof entry.data.url === "string") summary.image = entry.data.url;
  return summary;
}

export interface Usage {
  /** The entry holding the reference. */
  id: string;
  type: string;
  stage: Stage;
  path: string;
}

export class NotFoundError extends Error {}

/** Thrown when a save names the revision it started from and the entry has changed since. */
export class ConflictError extends Error {
  override readonly name = "ConflictError";
  constructor(readonly id: string) {
    super("Someone else saved this since you opened it.");
  }
}

/**
 * What a version is: one that was published, a draft thrown away by a discard, a draft a restore replaced, or what the
 * import published, kept as version 0 when something first replaces it (HIST-3).
 */
export type VersionKind = "published" | "discarded" | "replaced" | "imported";

export interface VersionInfo {
  version: number;
  /** When its content was made: for an imported version, when it last changed where it came from. */
  createdAt: string;
  kind: VersionKind;
  /** An imported version's import. */
  importedAt?: string;
}

/** An entry the import made: when its published content last changed, and when it was imported. */
export interface ImportedInfo {
  changedAt: string;
  importedAt: string;
  /** Whether what the import published is still the published content, kept in no version yet (HIST-3). */
  unrecorded: boolean;
}

/** What a discard took away: the draft, kept as a version, and the scheduled publishes removed with it. */
export interface Discarded {
  version: number;
  schedules: { id: string; action: "publish"; at: string }[];
}

/** Thrown when an old version can't be made valid against the current schema. */
export class RestoreError extends Error {
  constructor(
    readonly id: string,
    readonly version: number,
    readonly issues: Issue[],
  ) {
    super(`Cannot restore version ${version} of "${id}": ${issues.map((issue) => `${issue.path}: ${issue.message}`).join("; ")}.`);
  }
}

/** Thrown when an operation would leave a reference dangling. `usages` says where the entry is used. */
export class ReferencedError extends Error {
  override readonly name = "ReferencedError";
  constructor(
    readonly action: "delete" | "unpublish",
    readonly id: string,
    readonly usages: Usage[],
  ) {
    super(`Cannot ${action} "${id}": it is referenced by ${usages.map((usage) => `${usage.type} "${usage.id}" (${usage.stage}) at ${usage.path}`).join(", ")}.`);
  }
}

/** Thrown when publishing would make published content point at unpublished entries. */
export class PublishBlockedError extends Error {
  override readonly name = "PublishBlockedError";
  constructor(
    readonly id: string,
    readonly unpublished: { path: string; target: string }[],
  ) {
    super(`Cannot publish "${id}": ${unpublished.map((ref) => `${ref.path} points at unpublished entry "${ref.target}"`).join("; ")}.`);
  }
}

/** An entry to load as it is, from another system (LOAD-1). Times are that system's; without them, now. */
export interface ImportEntry {
  id: string;
  type: string;
  data: Record<string, unknown>;
  createdAt?: string | number | Date;
  /** The source's revision of the entry, kept as its updated time. */
  updatedAt?: string | number | Date;
  /** When it was first published. */
  publishedAt?: string | number | Date | null;
  /** Loaded published, as it was there, or else as a draft. */
  published?: boolean;
  /** Its id in the source system, when that isn't its id here. */
  sourceId?: string;
  /**
   * DRAFT-2: unpublished changes over published content, written as its draft, checked as a save is. `updatedAt` is when
   * they were made, which becomes the entry's time, the published content's time being the draft's base.
   */
  draft?: { data: Record<string, unknown>; updatedAt?: string | number | Date };
}

export interface ImportOptions {
  batchSize?: number;
  onBatch?: (progress: { loaded: number; unchanged: number; skipped: number }) => void;
  /** The system the entries come from, recorded as their provenance. "import" if not given. */
  source?: string;
  /** Rewrites entries edited in the CMS since their import, which are otherwise left as they are and reported. */
  overwriteEdits?: boolean;
  /** What it purges at the CDN: the tags of what it changed, unless whoever runs it asks for one full purge (PURGE-2). */
  purge?: "tags" | "everything";
}

/** An entry an import brought in, as its provenance records it. */
export interface ImportedEntry {
  id: string;
  type: string;
  /** Saved, published or unpublished in the CMS since the import wrote it. */
  edited: boolean;
}

export interface ImportResult {
  /** Entries written: new, or changed since they were last loaded. */
  loaded: number;
  /** Entries already loaded with the same source revision and the same transformed data, left as they were. */
  unchanged: number;
  /** Entries edited in the CMS since their import (or made there), left as they are. */
  conflicts: { id: string; type: string; message: string }[];
  /** Entries refused, with the reasons a save would have given. None is left half-loaded. */
  skipped: { id: string; type: string; issues: Issue[] }[];
  /** Loaded, with something said about them: published content pointing at entries that aren't published, say. */
  warnings: { id: string; message: string }[];
  /** DRAFT-2: published entries loaded without the unpublished changes given with them, which a save would refuse. */
  draftsRefused: { id: string; type: string; issues: Issue[] }[];
  /** What changed, for the cache: the ids written and removed, and the query tags they answer to. */
  tags: string[];
}

export interface Store {
  create(type: string, data: Record<string, unknown>, options?: { id?: string; user?: CmsUser | null }): Promise<string>;
  /** Saves the draft and returns its new revision. With `revision`, refuses (ConflictError) if the entry has changed since it. */
  save(id: string, data: Record<string, unknown>, options?: { user?: CmsUser | null; revision?: string }): Promise<string>;
  /** Returns false when there was nothing new to publish. */
  publish(id: string): Promise<boolean>;
  unpublish(id: string): Promise<void>;
  /**
   * Throws away unpublished changes, so the draft is the published content again. The draft is kept first, as a
   * version marked "discarded", and the entry's scheduled publishes, which had nothing left to publish, go with it, in
   * the same transaction (UNDO-2, SCHED-5). Null if there was nothing to discard.
   */
  discard(id: string): Promise<Discarded | null>;
  delete(id: string): Promise<void>;
  /**
   * A new draft entry with the same content. A page's copy gets a path of its own next to the original's, a title
   * that says it is a copy, and new ids for its blocks. Returns the copy's id.
   */
  /** A copy of the entry as a new draft. Its set-once and system fields are empty, or set-once ones take `values` (LOCK-3). */
  duplicate(id: string, options?: { user?: CmsUser | null; values?: Record<string, unknown> }): Promise<string>;
  get(id: string, stage?: Stage): Promise<StoredEntry | null>;
  /** Every entry of a type, each as its draft if it has one, else as published. With `fields`, only those are read. */
  list(type: string, fields?: readonly string[]): Promise<StoredEntry[]>;
  /** Some entries' stored data, by id, as a stage reads it: what an access rule decides on (ACCESS-1). */
  dataOf(type: string, ids: readonly string[], stage: Stage): Promise<Map<string, Record<string, unknown>>>;
  /** Entries of a type whose label or detail contains the query, for pickers. */
  search(type: string, query: string, limit?: number): Promise<EntrySummary[]>;
  whereUsed(id: string): Promise<Usage[]>;
  /** How many entries use this one, by type (USED-1): an entry counts once, its draft's references or its published ones. */
  usageCounts(id: string, stage?: Stage): Promise<{ type: string; count: number }[]>;
  /** Every entry that reaches this one through references, at any depth, in either stage: what a change to it shows on. */
  entriesUsing(id: string): Promise<{ id: string; type: string }[]>;
  /** For entries of one type: whether each is published, and whether it has unpublished changes. */
  status(type: string, ids: readonly string[]): Promise<Record<string, { published: boolean; draft: boolean }>>;
  /** Whether an entry has unpublished changes: a draft, which is kept only while it differs from what is published (CHANGED-1). */
  hasDraft(id: string): Promise<boolean>;
  /** The versions of an entry, oldest first: one on every publish, and one for each draft a discard or a restore replaced. */
  versions(id: string): Promise<VersionInfo[]>;
  /** For an entry the import made, when its content and its import were (HIST-3, SMALL-17); null for any other. */
  imported(id: string): Promise<ImportedInfo | null>;
  /** One version's data, upgraded to the current schema. Null if there is no such version. */
  version(id: string, version: number): Promise<Record<string, unknown> | null>;
  /**
   * Upgrades an old version to the current schema and makes it the draft. Refused if it can't be made valid. A draft
   * it replaces is kept first, as a version marked "replaced", whose number it returns (UNDO-3).
   */
  restore(id: string, version: number): Promise<number | null>;
  /**
   * Loads many entries at once (LOAD-1), in batched transactions, with every rule a save applies; references are
   * checked and indexed once every entry is in. An entry whose source revision and transformed data are the ones
   * loaded before is left alone, and so is one edited in the CMS since (SAFE-1). One import runs at a time.
   * An interrupted load picks up its references on the next call.
   */
  importEntries(entries: Iterable<ImportEntry> | AsyncIterable<ImportEntry>, options?: ImportOptions): Promise<ImportResult>;
  /** The entries a source's imports brought in, by their provenance. */
  importedEntries(source: string): Promise<ImportedEntry[]>;
  /** Removes entries one by one (SAFE-3). One that something else still references stays, and is said. */
  /** `purge` is as an import's: its tags at the CDN, or one full purge in their place. */
  removeEntries(ids: readonly string[], options?: Pick<ImportOptions, "purge">): Promise<{ removed: string[]; refused: { id: string; message: string }[] }>;
}

export function createStore(config: CmsConfig, db: Db, migrations: readonly Migration[] = [], codeAt?: (path: string) => Promise<CodePageDef | undefined>): Store {
  const expectedTargets = new Map<string, readonly string[]>([...refSites(config).map((site): [string, readonly string[]] => [site.id, site.field.targets]), [ASSET_SITE, [ASSET_TYPE]]]);
  const typeOf = (name: string): TypeDef => {
    const def = config.types.get(name);
    if (!def) throw new NotFoundError(`Unknown type "${name}".`);
    return def;
  };

  async function entryType(tx: Queryable, id: string): Promise<TypeDef> {
    const { rows } = await tx.query<{ type: string }>(`select type from ${ENTRIES} where id = $1`, [id]);
    if (!rows[0]) throw new NotFoundError(`No entry "${id}".`);
    return typeOf(rows[0].type);
  }

  async function checkTargets(tx: Queryable, refs: RefRow[]): Promise<Issue[]> {
    if (refs.length === 0) return [];
    const { rows } = await tx.query<{ id: string; type: string }>(`select id, type from ${ENTRIES} where id = any($1::text[])`, [
      [...new Set(refs.map((ref) => ref.target))],
    ]);
    const types = new Map(rows.map((row) => [row.id, row.type]));
    const issues: Issue[] = [];
    for (const ref of refs) {
      const actual = types.get(ref.target);
      const wanted = expectedTargets.get(ref.site);
      if (!actual) issues.push({ path: ref.path, message: `references missing entry "${ref.target}"` });
      else if (wanted && !wanted.includes(actual)) issues.push({ path: ref.path, message: `must reference a ${wanted.join(" or ")}, not a ${actual}` });
    }
    return issues;
  }

  const fragmentSites = config.types.has(FRAGMENT_TYPE) ? refSites(config).filter((site) => site.field.targets.includes(FRAGMENT_TYPE)).map((site) => site.id) : [];

  /**
   * What only the fragments themselves can say about the places an entry uses them: that each may go where it is put
   * (every component at its top is allowed there), and that a fragment doesn't end up inside itself.
   */
  async function fragmentIssues(tx: Queryable, def: TypeDef, id: string, data: Record<string, unknown>): Promise<Issue[]> {
    const placements = fragmentSites.length > 0 ? fragmentPlacements(config, def.name, data) : [];
    if (placements.length === 0) return [];
    // The fragments used, and those inside them at any depth, in either stage: what is published was once a draft.
    const { rows } = await tx.query<{ id: string; name: string; blocks: Block[] | null }>(
      `with recursive down(id, depth) as (
         select unnest($1::text[]), 1
         union
         select r.target_id, d.depth + 1 from down d join ${REFS} r on r.source_id = d.id and r.site = any($2::text[]) where d.depth < $3
       )
       select d.id, t.name, t.blocks from (select distinct id from down) d
       cross join lateral (select name, blocks from ${quote(tableName(FRAGMENT_TYPE))} t where t.entry_id = d.id order by (t.stage = 'draft') desc limit 1) t`,
      [[...new Set(placements.map((placement) => placement.fragment))], fragmentSites, config.maxDepth + 1],
    );
    const fragments = Object.fromEntries(rows.map((row) => [row.id, { name: row.name, blocks: row.blocks ?? [] }]));
    const within = def.name === FRAGMENT_TYPE && rows.some((row) => row.id === id);
    const issues: Issue[] = [];
    for (const placement of placements) {
      const fragment = fragments[placement.fragment];
      if (!fragment) continue;
      if (within && (placement.fragment === id || fragmentsWithin(fragments, placement.fragment).has(id))) {
        issues.push({ path: placement.path, message: placement.fragment === id ? "would put the fragment inside itself" : `would put the fragment inside itself, through "${fragment.name}"` });
        continue;
      }
      const problem = fragmentPlacementProblem(fragmentRoots(fragments, placement.fragment), placement.allow);
      if (problem) issues.push({ path: placement.path, message: `fragment "${fragment.name}" ${problem}` });
    }
    // A loop that only shows in what is published elsewhere still is one.
    if (within && issues.length === 0) issues.push({ path: placements[0]!.path, message: "would put the fragment inside itself" });
    return issues;
  }

  /**
   * Holds each path until the transaction ends, in one order, so that whoever checks a path next sees what this one
   * writes to it. Without it, two saves at once could both find a path free (SAFE-8).
   */
  async function lockPaths(tx: Queryable, paths: readonly string[]): Promise<void> {
    if (paths.length === 0) return;
    await tx.query(`select pg_advisory_xact_lock($1::int4, h) from (select distinct hashtext(p) as h from unnest($2::text[]) p order by 1) locks`, [PATH_LOCK, [...paths]]);
  }

  /** Whether any other page, of any page type, draft or published, already has a path. Two pages can't answer one address. */
  async function pathTaken(tx: Queryable, path: string, self: string): Promise<boolean> {
    await lockPaths(tx, [path]);
    const lookups = [...config.pages.keys()].map((name) => `select 1 from ${quote(tableName(name))} where path = $1 and entry_id <> $2`);
    if (lookups.length === 0) return false;
    const { rows } = await tx.query(`${lookups.join(" union all ")} limit 1`, [path, self]);
    return rows.length > 0;
  }

  /**
   * UNIQUE-1: each unique field's value that another entry of the type already holds, in any stage. The value is held
   * until the transaction ends, so a second save of it waits and then finds it taken.
   */
  async function uniqueIssues(tx: Queryable, def: TypeDef, id: string, data: Record<string, unknown>, found: readonly Issue[]): Promise<Issue[]> {
    const issues: Issue[] = [];
    const { columns } = modelOf(def);
    for (const [name, field] of Object.entries(def.fields)) {
      const value = data[name];
      if (!field.options.unique || value === undefined || value === null || (typeof value === "string" && value.trim() === "")) continue;
      if (found.some((issue) => issue.path === name)) continue;
      const column = columns.find((each) => each.field === name);
      if (!column) continue;
      await tx.query(`select pg_advisory_xact_lock($1::int4, hashtext($2))`, [UNIQUE_LOCK, JSON.stringify([def.name, name, value])]);
      const { rows } = await tx.query<{ entry_id: string; row: Record<string, unknown> }>(
        `select entry_id, to_jsonb(t) - 'cms_search' as row from ${quote(tableName(def.name))} t where ${quote(column.name)} = $1 and entry_id <> $2 order by (stage = 'published') desc limit 1`,
        [encodeValue(column, value), id],
      );
      const other = rows[0];
      if (!other) continue;
      const { label } = summaryOf(def, decodeRow(modelOf(def), other.row));
      issues.push({ path: name, message: `is already used by “${label}”`, entry: { id: other.entry_id, type: def.name, label } });
    }
    return issues;
  }

  /** Writes the draft. One equal to the published version isn't kept (CHANGED-1): false then. */
  async function writeDraft(tx: Queryable, def: TypeDef, id: string, input: Record<string, unknown>, user: CmsUser | null = null, creating = false): Promise<boolean> {
    // Hooks see no id while an entry is being created, and may hand back replacement data.
    const context = { type: def.name, user, ...(creating ? {} : { id }) };
    let data = input;
    for (const hooks of config.hooksFor(def.name)) data = (await hooks.beforeValidate?.({ ...context, data })) ?? data;
    const refs = extractRefs(config, def.name, data);
    const issues = [...validateEntry(config, def.name, data), ...(await checkTargets(tx, refs))];
    if (issues.length === 0) issues.push(...(await fragmentIssues(tx, def, id, data)));
    if (config.pages.has(def.name) && typeof data.path === "string") {
      if (await pathTaken(tx, data.path, id)) issues.push({ path: "path", message: "is the address of another page" });
      else {
        const code = await codeAt?.(data.path);
        if (code) issues.push({ path: "path", message: `is the address of a page built into the site (${code.label})` });
      }
    }
    issues.push(...(await uniqueIssues(tx, def, id, data, issues)));
    if (issues.length > 0) throw new ValidationError(issues);
    for (const hooks of config.hooksFor(def.name)) data = (await hooks.beforeSave?.({ ...context, data })) ?? data;
    const stored = extractRefs(config, def.name, data);
    const hadDraft = !creating && (await tx.query(`select 1 from ${quote(tableName(def.name))} where entry_id = $1 and stage = 'draft'`, [id])).rows.length > 0;

    const { columns } = modelOf(def);
    const names = ["entry_id", "stage", ...columns.map((column) => quote(column.name))];
    const values = ["$1", "'draft'", ...columns.map((column, index) => placeholder(column, index + 2))];
    const updates = columns.map((column) => `${quote(column.name)} = excluded.${quote(column.name)}`);
    await tx.query(
      `insert into ${quote(tableName(def.name))} (${names.join(", ")}) values (${values.join(", ")})
       on conflict (entry_id, stage) do ${updates.length > 0 ? `update set ${updates.join(", ")}` : "nothing"}`,
      [id, ...columns.map((column) => encodeValue(column, data[column.field]))],
    );
    await tx.query(`delete from ${REFS} where source_id = $1 and stage = 'draft'`, [id]);
    if (stored.length > 0) {
      await tx.query(
        `insert into ${REFS} (source_id, stage, site, path, position, target_id)
         select $1, 'draft', site, path, position, target from jsonb_to_recordset($2::jsonb) as r(site text, path text, position int, target text)`,
        [id, JSON.stringify(stored)],
      );
    }
    const cleared = creating ? [] : await clearUnchangedDrafts(tx, config, def.name, modelOf(def), [id]);
    // CHANGED-6: a draft taken back to what is published leaves the entry's time as it was before that draft.
    if (cleared.length > 0) await tx.query(`update ${ENTRIES} set updated_at = coalesce(draft_base, updated_at), draft_base = null where id = $1`, [id]);
    else await tx.query(`update ${ENTRIES} set draft_base = ${hadDraft ? "draft_base" : "updated_at"}, updated_at = now() where id = $1`, [id]);
    return cleared.length === 0;
  }

  async function readRow(tx: Queryable, def: TypeDef, id: string, stage: Stage): Promise<{ stage: Stage; row: Record<string, unknown> } | undefined> {
    const { rows } = await tx.query<{ stage: Stage; row: Record<string, unknown> }>(
      `select t.stage, to_jsonb(t) - 'cms_search' as row from ${quote(tableName(def.name))} t
       where t.entry_id = $1 ${stage === "published" ? "and t.stage = 'published'" : ""}
       order by (t.stage = 'draft') desc limit 1`,
      [id],
    );
    return rows[0];
  }

  const when = (value: string | number | Date | null | undefined): string | null =>
    value === undefined || value === null ? null : new Date(typeof value === "string" && /^\d+$/.test(value) ? Number(value) : value).toISOString();

  /** The tables an import parks what it can only check at the end in: references, and entries placing fragments. */
  async function stagingTables(): Promise<void> {
    await db.query(`create table if not exists ${IMPORT_REFS} (source_id text not null, stage text not null, site text not null, path text not null, position int not null, target_id text not null)`);
    await db.query(`create table if not exists ${IMPORT_CHECKS} (entry_id text primary key)`);
    await db.query(`create table if not exists ${IMPORT_COLUMNS} (entry_id text not null, stage text not null, table_name text not null, column_name text not null, target_id text not null)`);
  }

  /**
   * Writes one valid entry as it was: its row in the stage it was in, its times, its provenance, and its references
   * parked. No version: an entry's history starts at its first publish here (OWN-5).
   */
  async function writeImported(tx: Queryable, def: TypeDef, entry: ImportEntry, data: Record<string, unknown>, existing: boolean, provenance: { source: string; hash: string }, draft?: Record<string, unknown>): Promise<void> {
    const stage: Stage = entry.published ? "published" : "draft";
    const table = quote(tableName(def.name));
    const created = when(entry.createdAt);
    const updated = when(entry.updatedAt);
    const published = entry.published ? (when(entry.publishedAt) ?? updated) : null;
    if (existing) {
      await tx.query(`delete from ${table} where entry_id = $1`, [entry.id]);
      await tx.query(`delete from ${REFS} where source_id = $1`, [entry.id]);
      await tx.query(`delete from ${IMPORT_REFS} where source_id = $1`, [entry.id]);
      await tx.query(`delete from ${IMPORT_COLUMNS} where entry_id = $1`, [entry.id]);
      // The entry's revision always moves on: to the source's newer time, or to now when the source's time is the same.
      await tx.query(
        `update ${ENTRIES} set created_at = coalesce($2::timestamptz, created_at), updated_at = case when $3::timestamptz > updated_at then $3::timestamptz else now() end, published_at = $4::timestamptz where id = $1`,
        [entry.id, created, updated, published ?? (entry.published ? new Date().toISOString() : null)],
      );
    } else {
      await tx.query(
        `insert into ${ENTRIES} (id, type, created_at, updated_at, published_at) values ($1, $2, coalesce($3::timestamptz, now()), coalesce($4::timestamptz, now()), $5::timestamptz)`,
        [entry.id, def.name, created, updated, published ?? (entry.published ? new Date().toISOString() : null)],
      );
    }
    await writeStage(tx, def, entry.id, stage, data);
    if (draft) {
      await writeStage(tx, def, entry.id, "draft", draft);
      await tx.query(
        `update ${ENTRIES} set draft_base = updated_at, updated_at = case when $2::timestamptz > updated_at then $2::timestamptz else now() end where id = $1`,
        [entry.id, when(entry.draft?.updatedAt) ?? new Date().toISOString()],
      );
    }
    await tx.query(
      `insert into ${PROVENANCE} (entry_id, source, source_id, source_revision, hash, revision)
       select $1, $2, $3, $4, $5, updated_at::text from ${ENTRIES} where id = $1
       on conflict (entry_id) do update set source = excluded.source, source_id = excluded.source_id, source_revision = excluded.source_revision,
         hash = excluded.hash, revision = excluded.revision, imported_at = now()`,
      [entry.id, provenance.source, entry.sourceId ?? entry.id, updated, provenance.hash],
    );
  }

  /** One stage's row of an imported entry, with its references parked until the import's end. */
  async function writeStage(tx: Queryable, def: TypeDef, id: string, stage: Stage, data: Record<string, unknown>): Promise<void> {
    const table = quote(tableName(def.name));
    const { columns } = modelOf(def);
    const names = ["entry_id", "stage", ...columns.map((column) => quote(column.name))];
    const values = ["$1", "$2", ...columns.map((column, index) => placeholder(column, index + 3))];
    // A reference column is a foreign key, and its target may come later in the import: it is filled in at the end.
    const later = columns.filter((column) => column.type === "ref" && typeof data[column.field] === "string");
    await tx.query(`insert into ${table} (${names.join(", ")}) values (${values.join(", ")})`, [id, stage, ...columns.map((column) => (later.includes(column) ? null : encodeValue(column, data[column.field])))]);
    for (const column of later) {
      await tx.query(`insert into ${IMPORT_COLUMNS} (entry_id, stage, table_name, column_name, target_id) values ($1, $2, $3, $4, $5)`, [id, stage, tableName(def.name), column.name, data[column.field]]);
    }
    const refs = extractRefs(config, def.name, data);
    if (refs.length > 0) {
      await tx.query(
        `insert into ${IMPORT_REFS} (source_id, stage, site, path, position, target_id)
         select $1, $2, site, path, position, target from jsonb_to_recordset($3::jsonb) as r(site text, path text, position int, target text)`,
        [id, stage, JSON.stringify(refs)],
      );
    }
    if (fragmentSites.length > 0 && fragmentPlacements(config, def.name, data).length > 0) await tx.query(`insert into ${IMPORT_CHECKS} (entry_id) values ($1) on conflict do nothing`, [id]);
  }

  /** What an import makes of an entry, as a hash: when it changes, the entry is written again even if its source time didn't. */
  async function hashOf(entry: ImportEntry): Promise<string> {
    const text = canonical({ type: entry.type, data: entry.data, published: entry.published ?? false, createdAt: when(entry.createdAt), publishedAt: when(entry.publishedAt), ...(entry.draft ? { draft: entry.draft.data, draftAt: when(entry.draft.updatedAt) } : {}) });
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  }

  /**
   * Removes entries an import refused after they were written. One that something else already references stays, and
   * is said; what was wrong with it (its parked references to `broken` targets) is dropped, so the import can finish.
   */
  async function unload(ids: readonly string[], result: ImportResult, broken: ReadonlyMap<string, readonly string[]> = new Map()): Promise<string[]> {
    const removed: string[] = [];
    for (const id of ids) {
      try {
        await db.transaction(async (tx) => {
          await tx.query(`delete from ${IMPORT_REFS} where source_id = $1`, [id]);
          await tx.query(`delete from ${IMPORT_CHECKS} where entry_id = $1`, [id]);
          await tx.query(`delete from ${IMPORT_COLUMNS} where entry_id = $1`, [id]);
          await tx.query(`delete from ${REFS} where source_id = $1`, [id]);
          const { rows } = await tx.query<{ type: string }>(`select type from ${ENTRIES} where id = $1`, [id]);
          if (rows[0] && config.types.has(rows[0].type)) await tx.query(`delete from ${quote(tableName(rows[0].type))} where entry_id = $1`, [id]);
          await tx.query(`delete from ${ENTRIES} where id = $1`, [id]);
        });
        removed.push(id);
      } catch {
        const targets = broken.get(id) ?? [];
        await db.query(`delete from ${IMPORT_REFS} where source_id = $1 and target_id = any($2::text[])`, [id, [...targets]]);
        await db.query(`delete from ${IMPORT_COLUMNS} where entry_id = $1 and target_id = any($2::text[])`, [id, [...targets]]);
        result.warnings.push({ id, message: targets.length > 0 ? `was refused, but other entries already reference it, so it stays, without its references to ${targets.map((target) => `"${target}"`).join(", ")}` : "was refused, but other entries already reference it, so it stays" });
      }
    }
    return removed;
  }

  /** The end of an import: every parked reference checked against what is now there, then indexed; then fragment placements. */
  async function finishImport(result: ImportResult): Promise<void> {
    for (;;) {
      const { rows } = await db.query<{ source_id: string; source_type: string; path: string; site: string; target_id: string; target_type: string | null }>(
        `select s.source_id, e.type as source_type, s.path, s.site, s.target_id, t.type as target_type
         from ${IMPORT_REFS} s join ${ENTRIES} e on e.id = s.source_id left join ${ENTRIES} t on t.id = s.target_id`,
      );
      const bad = new Map<string, { type: string; issues: Issue[]; targets: string[] }>();
      for (const row of rows) {
        const wanted = expectedTargets.get(row.site);
        const message = !row.target_type ? `references missing entry "${row.target_id}"` : wanted && !wanted.includes(row.target_type) ? `must reference a ${wanted.join(" or ")}, not a ${row.target_type}` : undefined;
        if (!message) continue;
        const found = bad.get(row.source_id) ?? bad.set(row.source_id, { type: row.source_type, issues: [], targets: [] }).get(row.source_id)!;
        found.issues.push({ path: row.path, message });
        found.targets.push(row.target_id);
      }
      if (bad.size === 0) break;
      for (const id of await unload([...bad.keys()], result, new Map([...bad].map(([source, found]) => [source, found.targets])))) {
        result.skipped.push({ id, type: bad.get(id)!.type, issues: bad.get(id)!.issues });
        result.loaded--;
      }
      // Something else may have pointed at what just went, so look again.
    }
    await db.transaction(async (tx) => {
      const { rows: pairs } = await tx.query<{ table_name: string; column_name: string }>(`select distinct table_name, column_name from ${IMPORT_COLUMNS} order by 1, 2`);
      for (const pair of pairs) {
        await tx.query(
          `update ${quote(pair.table_name)} t set ${quote(pair.column_name)} = c.target_id from ${IMPORT_COLUMNS} c
           where c.entry_id = t.entry_id and c.stage = t.stage and c.table_name = $1 and c.column_name = $2`,
          [pair.table_name, pair.column_name],
        );
      }
      await tx.query(`insert into ${REFS} (source_id, stage, site, path, position, target_id) select source_id, stage, site, path, position, target_id from ${IMPORT_REFS}`);
      // Emptied by truncation, which gives the space back at once: a large import parks hundreds of thousands of rows.
      await tx.query(`truncate ${IMPORT_REFS}, ${IMPORT_COLUMNS}`);
    });
    const { rows: checks } = await db.query<{ entry_id: string; type: string }>(`select c.entry_id, e.type from ${IMPORT_CHECKS} c join ${ENTRIES} e on e.id = c.entry_id order by c.entry_id`);
    for (const check of checks) {
      const def = typeOf(check.type);
      const found = await readRow(db, def, check.entry_id, "draft");
      const issues = found ? await fragmentIssues(db, def, check.entry_id, decodeRow(modelOf(def), found.row)) : [];
      if (issues.length > 0 && (await unload([check.entry_id], result)).length > 0) {
        result.skipped.push({ id: check.entry_id, type: check.type, issues });
        result.loaded--;
      }
    }
    await db.query(`truncate ${IMPORT_CHECKS}`);
    // Published content pointing at what isn't published: a publish here would refuse it, but it was so there.
    const { rows: unpublished } = await db.query<{ source_id: string; target_id: string }>(
      `select distinct r.source_id, r.target_id from ${REFS} r join ${ENTRIES} t on t.id = r.target_id
       where r.stage = 'published' and t.published_at is null and r.source_id = any($1::text[]) order by r.source_id, r.target_id`,
      [result.tags],
    );
    for (const row of unpublished) result.warnings.push({ id: row.source_id, message: `is published, and points at "${row.target_id}", which isn't` });
  }

  /** DRAFT-2: an imported entry's unpublished changes as a save would store them, or why a save would refuse them. None when they change nothing. */
  async function importedDraft(def: TypeDef, entry: ImportEntry, published: Record<string, unknown>, taken: ReadonlyMap<string, string>, context: { type: string; user: null; id: string }): Promise<{ data: Record<string, unknown> } | { issues: Issue[] } | undefined> {
    let data = entry.draft!.data;
    for (const hooks of config.hooksFor(def.name)) data = (await hooks.beforeValidate?.({ ...context, data })) ?? data;
    const issues = validateEntry(config, def.name, data);
    const path = config.pages.has(def.name) && typeof data.path === "string" ? data.path : undefined;
    if (path !== undefined && taken.has(path) && taken.get(path) !== entry.id) issues.push({ path: "path", message: "is the address of another page" });
    if (issues.length > 0) return { issues };
    for (const hooks of config.hooksFor(def.name)) data = (await hooks.beforeSave?.({ ...context, data })) ?? data;
    return sameAsPublished(config, def.name, published, data) ? undefined : { data };
  }

  /** The published data of entries, by id, with when each was first published as `$publishedAt`: none for one that isn't published. */
  async function publishedData(tx: Queryable, entries: readonly { id: string; type: string }[]): Promise<Map<string, Record<string, unknown>>> {
    const out = new Map<string, Record<string, unknown>>();
    const byType = new Map<string, string[]>();
    for (const { id, type } of entries) if (config.types.has(type)) byType.set(type, [...(byType.get(type) ?? []), id]);
    for (const [type, ids] of byType) {
      const model = modelOf(typeOf(type));
      const { rows } = await tx.query<{ id: string; row: Record<string, unknown>; publishedAt: string | null }>(`select t.entry_id as id, to_jsonb(t) - 'cms_search' as row, e.published_at::text as "publishedAt" from ${quote(tableName(type))} t join ${ENTRIES} e on e.id = t.entry_id where t.entry_id = any($1::text[]) and t.stage = 'published'`, [ids]);
      for (const row of rows) out.set(row.id, { ...decodeRow(model, row.row), [PUBLISHED_AT]: row.publishedAt });
    }
    return out;
  }

  async function importLocked(entries: Iterable<ImportEntry> | AsyncIterable<ImportEntry>, options: ImportOptions): Promise<ImportResult> {
    await stagingTables();
    const size = options.batchSize ?? 250;
    const source = options.source ?? "import";
    const result: ImportResult = { loaded: 0, unchanged: 0, conflicts: [], skipped: [], warnings: [], draftsRefused: [], tags: [] };
    const tags = new Set<string>();
    const flush = async (batch: ImportEntry[]) => {
      if (batch.length === 0) return;
      const hashes = new Map(await Promise.all(batch.map(async (entry) => [entry, await hashOf(entry)] as const)));
      await db.transaction(async (tx) => {
        const { rows } = await tx.query<{ id: string; type: string; revision: string; imported: string | null; source_revision: string | null; hash: string | null }>(
          `select e.id, e.type, e.updated_at::text as revision, p.revision as imported, p.source_revision, p.hash
           from ${ENTRIES} e left join ${PROVENANCE} p on p.entry_id = e.id where e.id = any($1::text[])`,
          [batch.map((entry) => entry.id)],
        );
        const existing = new Map(rows.map((row) => [row.id, row]));
        const before = await publishedData(tx, rows);
        const keys = await keysBefore(config, tx, rows);
        const loaded: { id: string; type: string }[] = [];
        // Paths taken by other pages, already in or earlier in this batch.
        const paths = batch.filter((entry) => config.pages.has(entry.type) && typeof entry.data.path === "string").map((entry) => entry.data.path as string);
        await lockPaths(tx, paths);
        const lookups = [...config.pages.keys()].map((name) => `select path, entry_id from ${quote(tableName(name))} where path = any($1::text[])`);
        const taken = new Map<string, string>();
        if (paths.length > 0 && lookups.length > 0) for (const row of (await tx.query<{ path: string; entry_id: string }>(lookups.join(" union all "), [paths])).rows) if (!taken.has(row.path)) taken.set(row.path, row.entry_id);
        for (const entry of batch) {
          const def = config.types.get(entry.type);
          const was = existing.get(entry.id);
          const refuse = (issues: Issue[]) => void result.skipped.push({ id: entry.id, type: entry.type, issues });
          if (!def) refuse([{ path: "", message: `is of unknown type "${entry.type}"` }]);
          else if (was && was.type !== entry.type) refuse([{ path: "", message: `is already a ${was.type}` }]);
          else if (was && was.imported !== was.revision && !options.overwriteEdits) {
            // SAFE-1: saved, published or unpublished here since the import wrote it, or never imported at all.
            result.conflicts.push({ id: entry.id, type: entry.type, message: was.imported === null ? "was made in the CMS, not by an import" : "was edited in the CMS since it was imported" });
          } else if (was && was.imported === was.revision && was.source_revision === when(entry.updatedAt) && was.hash === hashes.get(entry)) result.unchanged++;
          else {
            const context = { type: def.name, user: null, id: entry.id };
            let data = entry.data;
            for (const hooks of config.hooksFor(def.name)) data = (await hooks.beforeValidate?.({ ...context, data })) ?? data;
            const issues = validateEntry(config, def.name, data);
            const path = config.pages.has(def.name) && typeof data.path === "string" ? data.path : undefined;
            if (path !== undefined && taken.has(path) && taken.get(path) !== entry.id) issues.push({ path: "path", message: "is the address of another page" });
            if (issues.length > 0) {
              refuse(issues);
              continue;
            }
            for (const hooks of config.hooksFor(def.name)) data = (await hooks.beforeSave?.({ ...context, data })) ?? data;
            if (path !== undefined) taken.set(path, entry.id);
            const draft = entry.published && entry.draft ? await importedDraft(def, entry, data, taken, context) : undefined;
            if (draft && "issues" in draft) result.draftsRefused.push({ id: entry.id, type: def.name, issues: draft.issues });
            await writeImported(tx, def, entry, data, Boolean(was), { source, hash: hashes.get(entry)! }, draft && "data" in draft ? draft.data : undefined);
            result.loaded++;
            loaded.push({ id: entry.id, type: def.name });
          }
        }
        // The views of each entry loaded that read what changed (DEPS-1), and the lists it was in or is in now (DEPS-2).
        const after = await publishedData(tx, loaded);
        const changes: EntryChange[] = loaded.map(({ id, type }) => ({ id, type, before: before.get(id) ?? null, after: after.get(id) ?? null }));
        for (const tag of await viewTags(config, tx, changes)) tags.add(tag);
        for (const tag of await changedListTags(config, tx, changes, keys)) tags.add(tag);
      });
      options.onBatch?.({ loaded: result.loaded, unchanged: result.unchanged, skipped: result.skipped.length });
    };
    let batch: ImportEntry[] = [];
    for await (const entry of entries) {
      batch.push(entry);
      if (batch.length >= size) {
        await flush(batch);
        batch = [];
      }
    }
    await flush(batch);
    result.tags = [...tags].sort();
    await finishImport(result);
    return result;
  }

  /** Removes entries and everything indexed from them, in one transaction. Refused if anything outside them points at one. */
  function removeTogether(ids: readonly string[]): Promise<void> {
    return db.transaction(async (tx) => {
      const { rows } = await tx.query<{ id: string }>(`select distinct r.target_id as id from ${REFS} r where r.target_id = any($1::text[]) and not (r.source_id = any($1::text[]))`, [[...ids]]);
      if (rows[0]) throw new ReferencedError("delete", rows[0].id, await usages(tx, rows[0].id));
      await tx.query(`delete from ${REFS} where source_id = any($1::text[])`, [[...ids]]);
      // Their rows first: a reference column refuses the delete of an entry it points at, even one going too.
      const { rows: types } = await tx.query<{ type: string }>(`select distinct type from ${ENTRIES} where id = any($1::text[])`, [[...ids]]);
      for (const { type } of types) if (config.types.has(type)) await tx.query(`delete from ${quote(tableName(type))} where entry_id = any($1::text[])`, [[...ids]]);
      await tx.query(`delete from ${ENTRIES} where id = any($1::text[])`, [[...ids]]);
    });
  }

  /**
   * Keeps an entry's data as its next version, under the latest migration. Returns the version's number. A published
   * version leaves `kind` empty, so publishing still works on a database a migration hasn't brought up to date yet.
   */
  async function recordVersion(tx: Queryable, id: string, data: Record<string, unknown>, kind: VersionKind): Promise<number> {
    const marked = kind !== "published";
    const { rows } = await tx.query<{ version: number }>(
      `insert into ${VERSIONS} (entry_id, version, migration, data${marked ? ", kind" : ""})
       select $1, coalesce((select max(version) from ${VERSIONS} where entry_id = $1), 0) + 1,
              (select max(id) from ${MIGRATIONS}), $2::jsonb${marked ? ", $3" : ""}
       returning version`,
      marked ? [id, JSON.stringify(data), kind] : [id, JSON.stringify(data)],
    );
    return rows[0]!.version;
  }

  /**
   * HIST-3: before anything replaces what the import published, that content is kept as version 0, of the kind
   * "imported", timed when it last changed. Only once, and only for an entry the import made and published.
   */
  async function keepImported(tx: Queryable, def: TypeDef, id: string): Promise<void> {
    // Asked first, so a database no import has touched, maybe from before versions had kinds, is read no further.
    const { rows: made } = await tx.query(`select 1 from ${PROVENANCE} where entry_id = $1`, [id]);
    if (made.length === 0) return;
    const { rows } = await tx.query<{ at: Date | string }>(
      `select coalesce(e.draft_base, e.updated_at) as at from ${ENTRIES} e join ${PROVENANCE} p on p.entry_id = e.id
       where e.id = $1 and e.published_at is not null
         and not exists (select 1 from ${VERSIONS} v where v.entry_id = e.id and (v.kind is null or v.kind = 'imported'))`,
      [id],
    );
    if (!rows[0]) return;
    const published = await readRow(tx, def, id, "published");
    if (!published) return;
    await tx.query(
      `insert into ${VERSIONS} (entry_id, version, migration, data, kind, created_at)
       values ($1, 0, (select max(id) from ${MIGRATIONS}), $2::jsonb, 'imported', $3) on conflict do nothing`,
      [id, JSON.stringify(decodeRow(modelOf(def), published.row)), new Date(rows[0].at).toISOString()],
    );
  }

  async function usages(tx: Queryable, id: string, stage?: Stage): Promise<Usage[]> {
    const { rows } = await tx.query<Usage>(
      `select r.source_id as id, e.type, r.stage, r.path from ${REFS} r join ${ENTRIES} e on e.id = r.source_id
       where r.target_id = $1 and r.source_id <> $1 ${stage ? "and r.stage = $2" : ""} order by r.source_id, r.stage, r.path`,
      stage ? [id, stage] : [id],
    );
    return rows;
  }

  return {
    create(type, data, options = {}) {
      const def = typeOf(type);
      const id = options.id ?? crypto.randomUUID();
      return db.transaction(async (tx) => {
        if (def.singleton) {
          const { rows } = await tx.query(`select 1 from ${ENTRIES} where type = $1 limit 1`, [type]);
          if (rows.length > 0) throw new ValidationError([{ path: "", message: `a ${type} entry already exists` }]);
        }
        await tx.query(`insert into ${ENTRIES} (id, type) values ($1, $2)`, [id, type]);
        await writeDraft(tx, def, id, data, options.user, true);
        return id;
      });
    },

    save(id, data, options = {}) {
      return db.transaction(async (tx) => {
        if (options.revision !== undefined) {
          const { rows } = await tx.query<{ revision: string }>(`select updated_at::text as revision from ${ENTRIES} where id = $1 for update`, [id]);
          if (rows[0] && rows[0].revision !== options.revision) throw new ConflictError(id);
        }
        await writeDraft(tx, await entryType(tx, id), id, data, options.user);
        const { rows } = await tx.query<{ revision: string }>(`select updated_at::text as revision from ${ENTRIES} where id = $1`, [id]);
        return rows[0]!.revision;
      });
    },

    publish(id) {
      return db.transaction(async (tx) => {
        const def = await entryType(tx, id);
        const draft = await readRow(tx, def, id, "draft");
        if (!draft || draft.stage !== "draft") return false;
        const data = decodeRow(modelOf(def), draft.row);
        const issues = validateEntry(config, def.name, data);
        if (issues.length > 0) throw new ValidationError(issues);

        const { rows: unpublished } = await tx.query<{ path: string; target: string }>(
          `select r.path, r.target_id as target from ${REFS} r join ${ENTRIES} e on e.id = r.target_id
           where r.source_id = $1 and r.stage = 'draft' and r.target_id <> $1 and e.published_at is null order by r.path`,
          [id],
        );
        if (unpublished.length > 0) throw new PublishBlockedError(id, unpublished);

        await keepImported(tx, def, id);
        const table = quote(tableName(def.name));
        if (config.pages.has(def.name)) {
          // A page that moves leaves a redirect where it was. A page that arrives somewhere takes the place of any redirect there.
          const { rows: was } = await tx.query<{ path: string }>(`select path from ${table} where entry_id = $1 and stage = 'published'`, [id]);
          const before = was[0]?.path;
          await tx.query(`delete from ${REDIRECTS} where path = $1`, [data.path]);
          if (before !== undefined && before !== data.path) {
            await tx.query(
              `insert into ${REDIRECTS} (path, target_id, made_by) values ($1, $2, 'move')
               on conflict (path) do update set target_id = excluded.target_id, to_url = null, made_by = 'move', created_by = null, created_at = now()`,
              [before, id],
            );
            // An address that led to where it was, with a query, leads to where it is now: no chain (REDIR-4).
            await tx.query(
              `update ${REDIRECTS} set to_url = $2 || substr(to_url, length($1) + 1) where to_url = $1 or left(to_url, length($1) + 1) in ($1 || '?', $1 || '#')`,
              [before, data.path],
            );
          }
        }
        await tx.query(`delete from ${table} where entry_id = $1 and stage = 'published'`, [id]);
        await tx.query(`update ${table} set stage = 'published' where entry_id = $1 and stage = 'draft'`, [id]);
        await tx.query(`delete from ${REFS} where source_id = $1 and stage = 'published'`, [id]);
        await tx.query(`update ${REFS} set stage = 'published' where source_id = $1 and stage = 'draft'`, [id]);
        // When it was first published stays as it was: a newer version doesn't make it newer in a list (DECISIONS 0198).
        await tx.query(`update ${ENTRIES} set published_at = coalesce(published_at, now()), updated_at = now(), draft_base = null where id = $1`, [id]);
        await recordVersion(tx, id, data, "published");
        return true;
      });
    },

    unpublish(id) {
      return db.transaction(async (tx) => {
        const def = await entryType(tx, id);
        const used = await usages(tx, id, "published");
        if (used.length > 0) throw new ReferencedError("unpublish", id, used);
        await keepImported(tx, def, id);
        const table = quote(tableName(def.name));
        const { rows } = await tx.query(`select 1 from ${table} where entry_id = $1 and stage = 'draft'`, [id]);
        if (rows.length > 0) {
          await tx.query(`delete from ${table} where entry_id = $1 and stage = 'published'`, [id]);
          await tx.query(`delete from ${REFS} where source_id = $1 and stage = 'published'`, [id]);
        } else {
          await tx.query(`update ${table} set stage = 'draft' where entry_id = $1 and stage = 'published'`, [id]);
          await tx.query(`update ${REFS} set stage = 'draft' where source_id = $1 and stage = 'published'`, [id]);
        }
        await tx.query(`update ${ENTRIES} set published_at = null, updated_at = now(), draft_base = null where id = $1`, [id]);
      });
    },

    discard(id) {
      return db.transaction(async (tx) => {
        const def = await entryType(tx, id);
        const table = quote(tableName(def.name));
        const { rows } = await tx.query(`select 1 from ${table} where entry_id = $1 and stage = 'published' for update`, [id]);
        // An entry that was never published has only its draft; discarding that would delete the entry.
        if (rows.length === 0) return null;
        const draft = await readRow(tx, def, id, "draft");
        if (!draft || draft.stage !== "draft") return null;
        const version = await recordVersion(tx, id, decodeRow(modelOf(def), draft.row), "discarded");
        await tx.query(`delete from ${table} where entry_id = $1 and stage = 'draft'`, [id]);
        await tx.query(`delete from ${REFS} where source_id = $1 and stage = 'draft'`, [id]);
        // A scheduled publish would have published this draft. A scheduled unpublish still has the published entry to act on.
        const { rows: schedules } = await tx.query<{ id: string; at: Date | string }>(
          `delete from ${SCHEDULE} where entry_id = $1 and action = 'publish' returning id, at`,
          [id],
        );
        await tx.query(`update ${ENTRIES} set updated_at = now(), draft_base = null where id = $1`, [id]);
        return {
          version,
          schedules: schedules.map((row) => ({ id: row.id, action: "publish" as const, at: new Date(row.at).toISOString() })).sort((a, b) => a.at.localeCompare(b.at)),
        };
      });
    },

    duplicate(id, options = {}) {
      return db.transaction(async (tx) => {
        const def = await entryType(tx, id);
        if (def.singleton) throw new ValidationError([{ path: "", message: `there is only ever one ${def.name}` }]);
        const found = await readRow(tx, def, id, "draft");
        if (!found) throw new NotFoundError(`No entry "${id}".`);
        const data = JSON.parse(JSON.stringify(decodeRow(modelOf(def), found.row))) as Record<string, unknown>;
        for (const [name, field] of Object.entries(def.fields)) {
          if (field.kind !== "blocks" || !Array.isArray(data[name])) continue;
          const before = data[name] as Block[];
          data[name] = before.map((block) => cloneBlock(block, newBlockId));
          // A fragment's parameters name its blocks, which have new ids now. A copy keeps its blocks in the same order.
          if (def.name === FRAGMENT_TYPE && name === "blocks" && Array.isArray(data.params)) {
            const copies = [...walkBlocks(data[name] as Block[])];
            const renamed = new Map([...walkBlocks(before)].map((block, index) => [block.id, copies[index]!.id]));
            data.params = (data.params as FragmentParam[]).map((param) => ({ ...param, block: renamed.get(param.block) ?? param.block }));
          }
        }
        for (const [name, fixed] of fixedFields(def.fields)) {
          if (fixed === "once" && options.values?.[name] !== undefined) data[name] = options.values[name];
          else delete data[name];
        }
        // UNIQUE-1: the copy can't hold the entry's own value, so it is left empty or given its own.
        for (const [name, field] of Object.entries(def.fields)) {
          if (!field.options.unique || fixedOf(field)) continue;
          if (options.values?.[name] !== undefined) data[name] = options.values[name];
          else delete data[name];
        }
        if (def.name === FRAGMENT_TYPE && typeof data.name === "string") data.name = `${data.name} (copy)`;
        if (typeof data.title === "string") data.title = `${data.title} (copy)`;
        if (config.pages.has(def.name) && typeof data.path === "string") {
          // "/about" becomes "/about-copy", then "/about-copy-2". The home page's copy is "/home-copy".
          const base = `${data.path === "/" ? "/home" : data.path}-copy`;
          let path = base;
          for (let count = 2; await pathTaken(tx, path, ""); count++) path = `${base}-${count}`;
          data.path = path;
        }
        const copy = crypto.randomUUID();
        await tx.query(`insert into ${ENTRIES} (id, type) values ($1, $2)`, [copy, def.name]);
        await writeDraft(tx, def, copy, data, options.user ?? null, true);
        return copy;
      });
    },

    delete(id) {
      return db.transaction(async (tx) => {
        const def = await entryType(tx, id);
        const used = await usages(tx, id);
        if (used.length > 0) throw new ReferencedError("delete", id, used);
        // The redirects to the page go with it (by the foreign key), and so do the addresses that end at its path (REDIR-4).
        if (config.pages.has(def.name)) {
          const { rows } = await tx.query<{ path: string }>(`select path from ${quote(tableName(def.name))} where entry_id = $1 and stage = 'published'`, [id]);
          if (rows[0]) await tx.query(`delete from ${REDIRECTS} where to_url = $1 or left(to_url, length($1) + 1) in ($1 || '?', $1 || '#')`, [rows[0].path]);
        }
        await tx.query(`delete from ${REFS} where source_id = $1`, [id]);
        await tx.query(`delete from ${ENTRIES} where id = $1`, [id]);
      });
    },

    async get(id, stage = "draft") {
      const { rows } = await db.query<{ type: string; published_at: Date | string | null; updated_at: Date | string; revision: string }>(
        `select type, published_at, updated_at, updated_at::text as revision from ${ENTRIES} where id = $1`,
        [id],
      );
      if (!rows[0]) return null;
      const def = typeOf(rows[0].type);
      const found = await readRow(db, def, id, stage);
      if (!found) return null;
      const publishedAt = rows[0].published_at === null ? undefined : new Date(rows[0].published_at).toISOString();
      return { id, type: def.name, stage: found.stage, published: publishedAt !== undefined, data: decodeRow(modelOf(def), found.row), revision: rows[0].revision, updatedAt: new Date(rows[0].updated_at).toISOString(), ...(publishedAt ? { publishedAt } : {}) };
    },

    async list(type, fields) {
      const def = typeOf(type);
      const full = modelOf(def);
      // Only what is asked for: a list of 37k pages needs their titles, not their block trees.
      const model = fields ? { ...full, columns: full.columns.filter((column) => fields.includes(column.field)) } : full;
      const row = fields ? `jsonb_build_object(${model.columns.map((column) => `${literal(column.name)}, t.${quote(column.name)}`).join(", ")})` : "to_jsonb(t) - 'cms_search'";
      const { rows } = await db.query<{ id: string; stage: Stage; published: boolean; revision: string; row: Record<string, unknown> }>(
        `select distinct on (t.entry_id) t.entry_id as id, t.stage, e.published_at is not null as published, e.updated_at::text as revision, ${row} as row
         from ${quote(tableName(type))} t join ${ENTRIES} e on e.id = t.entry_id
         order by t.entry_id, (t.stage = 'draft') desc`,
      );
      return rows.map((each) => ({ id: each.id, type, stage: each.stage, published: each.published, revision: each.revision, data: decodeRow(model, each.row) }));
    },

    async dataOf(type, ids, stage) {
      const model = modelOf(typeOf(type));
      const { rows } = await db.query<{ id: string; row: Record<string, unknown> }>(
        `select distinct on (t.entry_id) t.entry_id as id, to_jsonb(t) - 'cms_search' as row from ${quote(tableName(type))} t
         where t.entry_id = any($1::text[]) ${stage === "published" ? "and t.stage = 'published'" : ""} order by t.entry_id, (t.stage = 'draft') desc`,
        [[...ids]],
      );
      return new Map(rows.map((row) => [row.id, decodeRow(model, row.row)]));
    },

    async search(type, query, limit = 50) {
      const def = typeOf(type);
      // A summary is made of text fields (and an asset's address): only those are read, and only those searched.
      const model = modelOf(def);
      const texts = model.columns.filter((column) => def.fields[column.field]?.kind === "text");
      const searched = texts.filter((column) => column.field !== "url" && column.field !== "mime");
      const words = searchWords(query).map(likeWord);
      // ACCESS-4: in one statement, with a limit, on each entry's draft if it has one: never the whole table in memory.
      // The pattern is always a parameter Postgres can type, whether a text field uses it or not.
      const hit = searched.length === 0 ? "cardinality($1::text[]) = 0" : `not exists (select 1 from unnest($1::text[]) w where not coalesce(${searched.map((column) => `t.${quote(column.name)} ilike w`).join(" or ")}, false))`;
      const row = texts.length > 0 ? `jsonb_build_object(${texts.map((column) => `${literal(column.name)}, t.${quote(column.name)}`).join(", ")})` : "'{}'::jsonb";
      const { rows } = await db.query<{ id: string; stage: Stage; published: boolean; revision: string; row: Record<string, unknown> }>(
        `select id, stage, published, revision, row from (
           select distinct on (t.entry_id) t.entry_id as id, t.stage, e.published_at is not null as published, e.updated_at::text as revision, ${row} as row, ${hit} as hit
           from ${quote(tableName(type))} t join ${ENTRIES} e on e.id = t.entry_id
           order by t.entry_id, (t.stage = 'draft') desc
         ) r where r.hit order by r.id limit $2`,
        [words, Math.max(0, Math.min(limit, Number.MAX_SAFE_INTEGER))],
      );
      const textModel = { ...model, columns: texts };
      return rows.map((each) => summarize(def, { id: each.id, type, stage: each.stage, published: each.published, revision: each.revision, data: decodeRow(textModel, each.row) }));
    },

    whereUsed: (id) => usages(db, id),

    async usageCounts(id, stage) {
      const { rows } = await db.query<{ type: string; count: number }>(
        `select e.type, count(distinct r.source_id)::int as count from ${REFS} r join ${ENTRIES} e on e.id = r.source_id
         where r.target_id = $1 and r.source_id <> $1 ${stage ? "and r.stage = $2" : ""} group by e.type order by count desc, e.type`,
        stage ? [id, stage] : [id],
      );
      return rows;
    },

    async entriesUsing(id) {
      const { rows } = await db.query<{ id: string; type: string }>(
        `with recursive up(id, depth) as (
           select $1::text, 0
           union
           select r.source_id, up.depth + 1 from ${REFS} r join up on r.target_id = up.id where up.depth < $2
         )
         select e.id, e.type from (select distinct id from up) u join ${ENTRIES} e on e.id = u.id where e.id <> $1 order by e.id`,
        [id, config.maxDepth],
      );
      return rows;
    },

    async hasDraft(id) {
      const { rows } = await db.query<{ type: string }>(`select type from ${ENTRIES} where id = $1`, [id]);
      if (!rows[0] || !config.types.has(rows[0].type)) return false;
      const { rows: drafts } = await db.query(`select 1 from ${quote(tableName(rows[0].type))} where entry_id = $1 and stage = 'draft'`, [id]);
      return drafts.length > 0;
    },

    async status(type, ids) {
      typeOf(type);
      const { rows } = await db.query<{ id: string; published: boolean; draft: boolean }>(
        `select e.id, e.published_at is not null as published,
                exists (select 1 from ${quote(tableName(type))} t where t.entry_id = e.id and t.stage = 'draft') as draft
         from ${ENTRIES} e where e.id = any($1::text[])`,
        [[...ids]],
      );
      return Object.fromEntries(rows.map((row) => [row.id, { published: row.published, draft: row.draft }]));
    },

    async version(id, version) {
      const { rows } = await db.query<{ type: string; migration: string | null; data: Record<string, unknown> }>(
        `select e.type, v.migration, v.data from ${VERSIONS} v join ${ENTRIES} e on e.id = v.entry_id where v.entry_id = $1 and v.version = $2`,
        [id, version],
      );
      return rows[0] ? upgradeData(config, migrations, rows[0].type, rows[0].data, rows[0].migration) : null;
    },

    async versions(id) {
      const { rows } = await db.query<{ version: number; createdAt: Date | string; kind: string | null; importedAt: Date | string | null }>(
        `select v.version, v.created_at as "createdAt", v.kind, case when v.kind = 'imported' then p.imported_at end as "importedAt"
         from ${VERSIONS} v left join ${PROVENANCE} p on p.entry_id = v.entry_id where v.entry_id = $1 order by v.version`,
        [id],
      );
      return rows.map((row) => ({
        version: row.version,
        createdAt: new Date(row.createdAt).toISOString(),
        kind: row.kind === "discarded" || row.kind === "replaced" || row.kind === "imported" ? row.kind : "published",
        ...(row.importedAt ? { importedAt: new Date(row.importedAt).toISOString() } : {}),
      }));
    },

    async imported(id) {
      const { rows } = await db.query<{ changedAt: Date | string; importedAt: Date | string; unrecorded: boolean }>(
        `select coalesce(e.draft_base, e.updated_at) as "changedAt", p.imported_at as "importedAt",
                e.published_at is not null and not exists (select 1 from ${VERSIONS} v where v.entry_id = e.id and (v.kind is null or v.kind = 'imported')) as unrecorded
         from ${ENTRIES} e join ${PROVENANCE} p on p.entry_id = e.id where e.id = $1`,
        [id],
      );
      const row = rows[0];
      return row ? { changedAt: new Date(row.changedAt).toISOString(), importedAt: new Date(row.importedAt).toISOString(), unrecorded: row.unrecorded } : null;
    },

    importEntries(entries, options = {}) {
      return db.lock(IMPORT_LOCK, () => importLocked(entries, options));
    },

    async importedEntries(source) {
      const { rows } = await db.query<ImportedEntry>(
        `select p.entry_id as id, e.type, e.updated_at::text <> p.revision as edited from ${PROVENANCE} p join ${ENTRIES} e on e.id = p.entry_id where p.source = $1 order by p.entry_id`,
        [source],
      );
      return rows;
    },

    async removeEntries(ids) {
      const { rows: present } = await db.query<{ id: string }>(`select id from ${ENTRIES} where id = any($1::text[]) order by id`, [[...ids]]);
      let left = present.map((row) => row.id);
      const removed: string[] = [];
      const refusals = new Map<string, string>();
      // One by one, again and again: an entry only another one going pointed at can go once that one has.
      for (let progress = true; progress && left.length > 0; ) {
        progress = false;
        for (const id of left) {
          try {
            await removeTogether([id]);
            removed.push(id);
            refusals.delete(id);
            progress = true;
          } catch (error) {
            refusals.set(id, error instanceof Error ? error.message : String(error));
          }
        }
        left = left.filter((id) => !removed.includes(id));
      }
      // Entries pointing only at each other, a cycle, go together.
      let cycle = [...left];
      for (let shrunk = true; shrunk && cycle.length > 0; ) {
        const { rows } = await db.query<{ id: string }>(`select distinct target_id as id from ${REFS} where target_id = any($1::text[]) and not (source_id = any($1::text[]))`, [cycle]);
        shrunk = rows.length > 0;
        cycle = cycle.filter((id) => !rows.some((row) => row.id === id));
      }
      if (cycle.length > 0) {
        await removeTogether(cycle);
        removed.push(...cycle);
      }
      return { removed, refused: left.filter((id) => !cycle.includes(id)).map((id) => ({ id, message: refusals.get(id)! })) };
    },
    restore(id, version) {
      return db.transaction(async (tx) => {
        const def = await entryType(tx, id);
        const { rows } = await tx.query<{ migration: string | null; data: Record<string, unknown> }>(
          `select migration, data from ${VERSIONS} where entry_id = $1 and version = $2`,
          [id, version],
        );
        if (!rows[0]) throw new NotFoundError(`Entry "${id}" has no version ${version}.`);
        await keepImported(tx, def, id);
        const data = upgradeData(config, migrations, def.name, rows[0].data, rows[0].migration);
        // The draft this replaces is kept first, so a restore never loses one (UNDO-3).
        const current = await readRow(tx, def, id, "draft");
        const replaced = current?.stage === "draft" ? await recordVersion(tx, id, decodeRow(modelOf(def), current.row), "replaced") : null;
        try {
          // A set-once or system field keeps today's value: an older version can't change it (LOCK-1).
          await writeDraft(tx, def, id, current ? withFixed(def.fields, data, decodeRow(modelOf(def), current.row)) : data);
        } catch (error) {
          if (isValidationError(error)) throw new RestoreError(id, version, error.issues);
          throw error;
        }
        return replaced;
      });
    },
  };
}
