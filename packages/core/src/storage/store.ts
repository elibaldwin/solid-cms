import type { Db, Queryable } from "../db/types";
import { refSites, type CmsConfig, type CmsUser } from "../schema/config";
import type { TypeDef } from "../schema/types";
import { ValidationError, isValidationError, validateEntry, type Issue } from "../schema/validate";
import { upgradeData } from "../migrate/versions";
import type { Migration } from "../migrate/runner";
import { ENTRIES, IMPORT_CHECKS, IMPORT_COLUMNS, IMPORT_REFS, MIGRATIONS, REDIRECTS, REFS, VERSIONS, decodeRow, encodeValue, literal, modelOf, placeholder, quote, tableName, type Stage } from "./names";
import { entryTags } from "../fetch/queries";
import { cloneBlock } from "../content/ops";
import { newBlockId } from "../content/templates";
import { FRAGMENT_TYPE, walkBlocks, type Block } from "../content/blocks";
import { fragmentPlacementProblem, fragmentPlacements, fragmentRoots, fragmentsWithin, type FragmentParam } from "../content/fragments";
import { ASSET_SITE, extractRefs, type RefRow } from "./refs";
import { ASSET_TYPE } from "../schema/fields";

export interface StoredEntry {
  id: string;
  type: string;
  /** The stage the data was read from. */
  stage: Stage;
  published: boolean;
  data: Record<string, unknown>;
  /** Changes whenever the entry is saved, published or unpublished. A save can require the one it started from. */
  revision: string;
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

/** A short description of an entry: its first text value as the label, its second as the detail. */
export function summarize(entry: StoredEntry): EntrySummary {
  const texts = Object.entries(entry.data).filter(([name, value]) => typeof value === "string" && value !== "" && name !== "url" && name !== "mime");
  const summary: EntrySummary = { id: entry.id, type: entry.type, label: String(texts[0]?.[1] ?? entry.id), published: entry.published };
  if (texts[1]) summary.detail = String(texts[1][1]);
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

export interface VersionInfo {
  version: number;
  createdAt: string;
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
  updatedAt?: string | number | Date;
  /** When it was first published. */
  publishedAt?: string | number | Date | null;
  /** Loaded published, as it was there, or else as a draft. */
  published?: boolean;
  /** Written even when its `updatedAt` is the one already loaded: a reference that had to wait for its target, say. */
  force?: boolean;
}

export interface ImportResult {
  /** Entries written: new, or changed since they were last loaded. */
  loaded: number;
  /** Entries already loaded with the same `updatedAt`, left as they were. */
  unchanged: number;
  /** Entries refused, with the reasons a save would have given. None is left half-loaded. */
  skipped: { id: string; type: string; issues: Issue[] }[];
  /** Loaded, with something said about them: published content pointing at entries that aren't published, say. */
  warnings: { id: string; message: string }[];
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
  /** Throws away unpublished changes, so the draft is the published content again. Returns false if there was nothing to discard. */
  discard(id: string): Promise<boolean>;
  delete(id: string): Promise<void>;
  /**
   * A new draft entry with the same content. A page's copy gets a path of its own next to the original's, a title
   * that says it is a copy, and new ids for its blocks. Returns the copy's id.
   */
  duplicate(id: string, options?: { user?: CmsUser | null }): Promise<string>;
  get(id: string, stage?: Stage): Promise<StoredEntry | null>;
  /** Every entry of a type, each as its draft if it has one, else as published. With `fields`, only those are read. */
  list(type: string, fields?: readonly string[]): Promise<StoredEntry[]>;
  /** Entries of a type whose label or detail contains the query, for pickers. */
  search(type: string, query: string, limit?: number): Promise<EntrySummary[]>;
  whereUsed(id: string): Promise<Usage[]>;
  /** Every entry that reaches this one through references, at any depth, in either stage: what a change to it shows on. */
  entriesUsing(id: string): Promise<{ id: string; type: string }[]>;
  /** For entries of one type: whether each is published, and whether it has unpublished changes. */
  status(type: string, ids: readonly string[]): Promise<Record<string, { published: boolean; draft: boolean }>>;
  /** The published versions of an entry, oldest first. One is recorded on every publish. */
  versions(id: string): Promise<VersionInfo[]>;
  /** One version's data, upgraded to the current schema. Null if there is no such version. */
  version(id: string, version: number): Promise<Record<string, unknown> | null>;
  /** Upgrades an old version to the current schema and makes it the draft. Refused if it can't be made valid. */
  restore(id: string, version: number): Promise<void>;
  /**
   * Loads many entries at once (LOAD-1), in batched transactions, with every rule a save applies; references are
   * checked and indexed once every entry is in. An entry whose `updatedAt` matches the one loaded before is left alone.
   * An interrupted load picks up its references on the next call.
   */
  importEntries(entries: Iterable<ImportEntry> | AsyncIterable<ImportEntry>, options?: { batchSize?: number; onBatch?: (progress: { loaded: number; unchanged: number; skipped: number }) => void }): Promise<ImportResult>;
  /** Removes entries an import no longer has. Refused for any that something else still references. */
  removeEntries(ids: readonly string[]): Promise<number>;
}

export function createStore(config: CmsConfig, db: Db, migrations: readonly Migration[] = []): Store {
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

  /** Whether any other page, of any page type, draft or published, already has a path. Two pages can't answer one address. */
  async function pathTaken(tx: Queryable, path: string, self: string): Promise<boolean> {
    const lookups = [...config.pages.keys()].map((name) => `select 1 from ${quote(tableName(name))} where path = $1 and entry_id <> $2`);
    if (lookups.length === 0) return false;
    const { rows } = await tx.query(`${lookups.join(" union all ")} limit 1`, [path, self]);
    return rows.length > 0;
  }

  async function writeDraft(tx: Queryable, def: TypeDef, id: string, input: Record<string, unknown>, user: CmsUser | null = null, creating = false): Promise<void> {
    // Hooks see no id while an entry is being created, and may hand back replacement data.
    const context = { type: def.name, user, ...(creating ? {} : { id }) };
    let data = input;
    for (const hooks of config.hooksFor(def.name)) data = (await hooks.beforeValidate?.({ ...context, data })) ?? data;
    const refs = extractRefs(config, def.name, data);
    const issues = [...validateEntry(config, def.name, data), ...(await checkTargets(tx, refs))];
    if (issues.length === 0) issues.push(...(await fragmentIssues(tx, def, id, data)));
    if (config.pages.has(def.name) && typeof data.path === "string" && (await pathTaken(tx, data.path, id))) issues.push({ path: "path", message: "is the address of another page" });
    if (issues.length > 0) throw new ValidationError(issues);
    for (const hooks of config.hooksFor(def.name)) data = (await hooks.beforeSave?.({ ...context, data })) ?? data;
    const stored = extractRefs(config, def.name, data);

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
    await tx.query(`update ${ENTRIES} set updated_at = now() where id = $1`, [id]);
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

  /** Writes one valid entry as it was: its row in the stage it was in, its times, a version if published, and its references parked. */
  async function writeImported(tx: Queryable, def: TypeDef, entry: ImportEntry, data: Record<string, unknown>, existing: boolean): Promise<void> {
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
      await tx.query(`update ${ENTRIES} set created_at = coalesce($2::timestamptz, created_at), updated_at = coalesce($3::timestamptz, now()), published_at = $4::timestamptz where id = $1`, [entry.id, created, updated, published ?? (entry.published ? new Date().toISOString() : null)]);
    } else {
      await tx.query(
        `insert into ${ENTRIES} (id, type, created_at, updated_at, published_at) values ($1, $2, coalesce($3::timestamptz, now()), coalesce($4::timestamptz, now()), $5::timestamptz)`,
        [entry.id, def.name, created, updated, published ?? (entry.published ? new Date().toISOString() : null)],
      );
    }
    const { columns } = modelOf(def);
    const names = ["entry_id", "stage", ...columns.map((column) => quote(column.name))];
    const values = ["$1", "$2", ...columns.map((column, index) => placeholder(column, index + 3))];
    // A reference column is a foreign key, and its target may come later in the import: it is filled in at the end.
    const later = columns.filter((column) => column.type === "ref" && typeof data[column.field] === "string");
    await tx.query(`insert into ${table} (${names.join(", ")}) values (${values.join(", ")})`, [entry.id, stage, ...columns.map((column) => (later.includes(column) ? null : encodeValue(column, data[column.field])))]);
    for (const column of later) {
      await tx.query(`insert into ${IMPORT_COLUMNS} (entry_id, stage, table_name, column_name, target_id) values ($1, $2, $3, $4, $5)`, [entry.id, stage, tableName(def.name), column.name, data[column.field]]);
    }
    const refs = extractRefs(config, def.name, data);
    if (refs.length > 0) {
      await tx.query(
        `insert into ${IMPORT_REFS} (source_id, stage, site, path, position, target_id)
         select $1, $2, site, path, position, target from jsonb_to_recordset($3::jsonb) as r(site text, path text, position int, target text)`,
        [entry.id, stage, JSON.stringify(refs)],
      );
    }
    if (fragmentSites.length > 0 && fragmentPlacements(config, def.name, data).length > 0) await tx.query(`insert into ${IMPORT_CHECKS} (entry_id) values ($1) on conflict do nothing`, [entry.id]);
    if (entry.published) {
      await tx.query(
        `insert into ${VERSIONS} (entry_id, version, migration, data, created_at, origin)
         select $1, coalesce((select max(version) from ${VERSIONS} where entry_id = $1), 0) + 1, (select max(id) from ${MIGRATIONS}), $2::jsonb, coalesce($3::timestamptz, now()), 'import'`,
        [entry.id, JSON.stringify(data), updated],
      );
    }
  }

  /** Removes entries an import refused after they were written. One that something else already references stays, and is said. */
  async function unload(ids: readonly string[], result: ImportResult): Promise<string[]> {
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
        result.warnings.push({ id, message: "was refused, but other entries already reference it, so it stays" });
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
      const bad = new Map<string, { type: string; issues: Issue[] }>();
      for (const row of rows) {
        const wanted = expectedTargets.get(row.site);
        const message = !row.target_type ? `references missing entry "${row.target_id}"` : wanted && !wanted.includes(row.target_type) ? `must reference a ${wanted.join(" or ")}, not a ${row.target_type}` : undefined;
        if (!message) continue;
        const found = bad.get(row.source_id) ?? bad.set(row.source_id, { type: row.source_type, issues: [] }).get(row.source_id)!;
        found.issues.push({ path: row.path, message });
      }
      if (bad.size === 0) break;
      for (const id of await unload([...bad.keys()], result)) {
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

        const table = quote(tableName(def.name));
        if (config.pages.has(def.name)) {
          // A page that moves leaves a redirect where it was. A page that arrives somewhere takes the place of any redirect there.
          const { rows: was } = await tx.query<{ path: string }>(`select path from ${table} where entry_id = $1 and stage = 'published'`, [id]);
          const before = was[0]?.path;
          await tx.query(`delete from ${REDIRECTS} where path = $1`, [data.path]);
          if (before !== undefined && before !== data.path) {
            await tx.query(`insert into ${REDIRECTS} (path, target_id) values ($1, $2) on conflict (path) do update set target_id = excluded.target_id, created_at = now()`, [before, id]);
          }
        }
        await tx.query(`delete from ${table} where entry_id = $1 and stage = 'published'`, [id]);
        await tx.query(`update ${table} set stage = 'published' where entry_id = $1 and stage = 'draft'`, [id]);
        await tx.query(`delete from ${REFS} where source_id = $1 and stage = 'published'`, [id]);
        await tx.query(`update ${REFS} set stage = 'published' where source_id = $1 and stage = 'draft'`, [id]);
        await tx.query(`update ${ENTRIES} set published_at = now(), updated_at = now() where id = $1`, [id]);
        await tx.query(
          `insert into ${VERSIONS} (entry_id, version, migration, data)
           select $1, coalesce((select max(version) from ${VERSIONS} where entry_id = $1), 0) + 1,
                  (select max(id) from ${MIGRATIONS}), $2::jsonb`,
          [id, JSON.stringify(data)],
        );
        return true;
      });
    },

    unpublish(id) {
      return db.transaction(async (tx) => {
        const def = await entryType(tx, id);
        const used = await usages(tx, id, "published");
        if (used.length > 0) throw new ReferencedError("unpublish", id, used);
        const table = quote(tableName(def.name));
        const { rows } = await tx.query(`select 1 from ${table} where entry_id = $1 and stage = 'draft'`, [id]);
        if (rows.length > 0) {
          await tx.query(`delete from ${table} where entry_id = $1 and stage = 'published'`, [id]);
          await tx.query(`delete from ${REFS} where source_id = $1 and stage = 'published'`, [id]);
        } else {
          await tx.query(`update ${table} set stage = 'draft' where entry_id = $1 and stage = 'published'`, [id]);
          await tx.query(`update ${REFS} set stage = 'draft' where source_id = $1 and stage = 'published'`, [id]);
        }
        await tx.query(`update ${ENTRIES} set published_at = null, updated_at = now() where id = $1`, [id]);
      });
    },

    discard(id) {
      return db.transaction(async (tx) => {
        const def = await entryType(tx, id);
        const table = quote(tableName(def.name));
        const { rows } = await tx.query(`select 1 from ${table} where entry_id = $1 and stage = 'published'`, [id]);
        // An entry that was never published has only its draft; discarding that would delete the entry.
        if (rows.length === 0) return false;
        const removed = await tx.query(`delete from ${table} where entry_id = $1 and stage = 'draft'`, [id]);
        await tx.query(`delete from ${REFS} where source_id = $1 and stage = 'draft'`, [id]);
        return removed.rowCount > 0;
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
        await entryType(tx, id);
        const used = await usages(tx, id);
        if (used.length > 0) throw new ReferencedError("delete", id, used);
        await tx.query(`delete from ${REFS} where source_id = $1`, [id]);
        await tx.query(`delete from ${ENTRIES} where id = $1`, [id]);
      });
    },

    async get(id, stage = "draft") {
      const { rows } = await db.query<{ type: string; published: boolean; revision: string }>(
        `select type, published_at is not null as published, updated_at::text as revision from ${ENTRIES} where id = $1`,
        [id],
      );
      if (!rows[0]) return null;
      const def = typeOf(rows[0].type);
      const found = await readRow(db, def, id, stage);
      if (!found) return null;
      return { id, type: def.name, stage: found.stage, published: rows[0].published, data: decodeRow(modelOf(def), found.row), revision: rows[0].revision };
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

    async search(type, query, limit = 50) {
      const needle = query.trim().toLowerCase();
      // A summary is made of text fields (and an asset's address): only those are read.
      const texts = Object.entries(typeOf(type).fields).filter(([, field]) => field.kind === "text").map(([name]) => name);
      const all = (await this.list(type, texts)).map(summarize);
      return all.filter((entry) => !needle || `${entry.label} ${entry.detail ?? ""}`.toLowerCase().includes(needle)).slice(0, limit);
    },

    whereUsed: (id) => usages(db, id),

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
      const { rows } = await db.query<VersionInfo>(
        `select version, created_at as "createdAt" from ${VERSIONS} where entry_id = $1 order by version`,
        [id],
      );
      return rows;
    },

    async importEntries(entries, options = {}) {
      await stagingTables();
      const size = options.batchSize ?? 250;
      const result: ImportResult = { loaded: 0, unchanged: 0, skipped: [], warnings: [], tags: [] };
      const tags = new Set<string>();
      const flush = async (batch: ImportEntry[]) => {
        if (batch.length === 0) return;
        await db.transaction(async (tx) => {
          const { rows } = await tx.query<{ id: string; type: string; updated: string }>(`select id, type, (extract(epoch from updated_at) * 1000)::bigint::text as updated from ${ENTRIES} where id = any($1::text[])`, [batch.map((entry) => entry.id)]);
          const existing = new Map(rows.map((row) => [row.id, row]));
          // Paths taken by other pages, already in or earlier in this batch.
          const paths = batch.filter((entry) => config.pages.has(entry.type) && typeof entry.data.path === "string").map((entry) => entry.data.path as string);
          const lookups = [...config.pages.keys()].map((name) => `select path, entry_id from ${quote(tableName(name))} where path = any($1::text[])`);
          const taken = new Map<string, string>();
          if (paths.length > 0 && lookups.length > 0) for (const row of (await tx.query<{ path: string; entry_id: string }>(lookups.join(" union all "), [paths])).rows) if (!taken.has(row.path)) taken.set(row.path, row.entry_id);
          for (const entry of batch) {
            const def = config.types.get(entry.type);
            const was = existing.get(entry.id);
            const refuse = (issues: Issue[]) => void result.skipped.push({ id: entry.id, type: entry.type, issues });
            if (!def) refuse([{ path: "", message: `is of unknown type "${entry.type}"` }]);
            else if (was && was.type !== entry.type) refuse([{ path: "", message: `is already a ${was.type}` }]);
            else if (was && !entry.force && entry.updatedAt !== undefined && was.updated === String(new Date(when(entry.updatedAt)!).getTime())) result.unchanged++;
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
              await writeImported(tx, def, entry, data, Boolean(was));
              result.loaded++;
              tags.add(entry.id);
              if (entry.published) for (const tag of entryTags(config, def.name, data)) tags.add(tag);
            }
          }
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
    },

    async removeEntries(ids) {
      if (ids.length === 0) return 0;
      return db.transaction(async (tx) => {
        const { rows } = await tx.query<{ id: string }>(`select distinct r.target_id as id from ${REFS} r where r.target_id = any($1::text[]) and not (r.source_id = any($1::text[]))`, [[...ids]]);
        if (rows[0]) throw new ReferencedError("delete", rows[0].id, await usages(tx, rows[0].id));
        await tx.query(`delete from ${REFS} where source_id = any($1::text[])`, [[...ids]]);
        // Their rows first: a reference column refuses the delete of an entry it points at, even one going too.
        const { rows: types } = await tx.query<{ type: string }>(`select distinct type from ${ENTRIES} where id = any($1::text[])`, [[...ids]]);
        for (const { type } of types) if (config.types.has(type)) await tx.query(`delete from ${quote(tableName(type))} where entry_id = any($1::text[])`, [[...ids]]);
        const removed = await tx.query(`delete from ${ENTRIES} where id = any($1::text[])`, [[...ids]]);
        return removed.rowCount;
      });
    },

    restore(id, version) {
      return db.transaction(async (tx) => {
        const def = await entryType(tx, id);
        const { rows } = await tx.query<{ migration: string | null; data: Record<string, unknown> }>(
          `select migration, data from ${VERSIONS} where entry_id = $1 and version = $2`,
          [id, version],
        );
        if (!rows[0]) throw new NotFoundError(`Entry "${id}" has no version ${version}.`);
        const data = upgradeData(config, migrations, def.name, rows[0].data, rows[0].migration);
        try {
          await writeDraft(tx, def, id, data);
        } catch (error) {
          if (isValidationError(error)) throw new RestoreError(id, version, error.issues);
          throw error;
        }
      });
    },
  };
}
