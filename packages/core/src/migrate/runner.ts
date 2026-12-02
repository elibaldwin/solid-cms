import type { Db, Queryable } from "../db/types";
import type { CmsConfig } from "../schema/config";
import { META, MIGRATIONS, REFS, decodeRow, encodeValue, placeholder, quote, type Stage, type TableModel } from "../schema/names";
import { extractRefs, type RefRow } from "../content/refs";
import { clearUnchangedDrafts } from "../content/unchanged";
import type { Renames } from "./plan";
import { emptySnapshot, modelOfSnapshot, sameSnapshot, snapshotOf, type Snapshot } from "./snapshot";

/** Maps one entry's stored data from before a migration to after it. Field renames are already applied. */
export type EntryTransform = (data: Record<string, unknown>) => Record<string, unknown>;

export interface Migration {
  id: string;
  sql: readonly string[];
  renames: Renames;
  needsTransform: Readonly<Record<string, readonly string[]>>;
  /** Data transforms by content type (its name after the migration). They run in the migration's transaction. */
  transform?: Readonly<Record<string, EntryTransform>>;
  /**
   * Content types whose rows the SQL rewrites in place, references and all: after it, and after the transforms, each
   * of their rows' reference index is rebuilt from what it now holds, as a transformed row's is (REGION-5).
   */
  reindex?: readonly string[];
  /** The structure after this migration. */
  snapshot: Snapshot;
}

export const defineMigration = (migration: Migration): Migration => migration;

export class MigrationError extends Error {}

const SNAPSHOT_KEY = "snapshot";
export const CONTENT_KEY = "content";

export async function ensureMeta(db: Queryable): Promise<void> {
  await db.query(`create table if not exists ${META} (key text primary key, value jsonb not null)`);
  await db.query(`create table if not exists ${MIGRATIONS} (id text primary key, applied_at timestamptz not null default now())`);
}

export async function readMeta<T>(db: Queryable, key: string): Promise<T | undefined> {
  const { rows } = await db.query<{ value: T }>(`select value from ${META} where key = $1`, [key]);
  return rows[0]?.value;
}

export async function writeMeta(db: Queryable, key: string, value: unknown): Promise<void> {
  await db.query(`insert into ${META} (key, value) values ($1, $2::jsonb) on conflict (key) do update set value = excluded.value`, [key, JSON.stringify(value)]);
}

/** The structure the database currently has. */
export async function appliedSnapshot(db: Db): Promise<Snapshot> {
  await ensureMeta(db);
  return (await readMeta<Snapshot>(db, SNAPSHOT_KEY)) ?? emptySnapshot();
}

export async function appliedMigrations(db: Db): Promise<string[]> {
  await ensureMeta(db);
  const { rows } = await db.query<{ id: string }>(`select id from ${MIGRATIONS} order by id`);
  return rows.map((row) => row.id);
}

export const renameKeys = (data: Record<string, unknown>, renamed: Record<string, string> = {}): Record<string, unknown> => {
  const out = { ...data };
  for (const [next, old] of Object.entries(renamed)) {
    if (old in out) {
      out[next] = out[old];
      delete out[old];
    }
  }
  return out;
};

export async function writeRow(tx: Queryable, model: TableModel, id: string, stage: Stage, data: Record<string, unknown>): Promise<void> {
  if (model.columns.length === 0) return;
  const sets = model.columns.map((column, index) => `${quote(column.name)} = ${placeholder(column, index + 3)}`);
  await tx.query(`update ${quote(model.table)} set ${sets.join(", ")} where entry_id = $1 and stage = $2`, [
    id,
    stage,
    ...model.columns.map((column) => encodeValue(column, data[column.field])),
  ]);
}

/** How many rows a pass over a table reads at a time: what it holds in memory, whatever the size of the table (SCALE-4). */
export const CONTENT_BATCH = 250;

export type StoredRow = { id: string; stage: Stage; data: Record<string, unknown> };

/**
 * One page of a table's rows, after a row (by entry id and stage), so that a pass over a large table holds a page at a
 * time. `from` reads a copy of the table instead (one a migration took before changing it), decoded as `model`.
 */
export async function readRowsAfter(tx: Queryable, model: TableModel, after: { id: string; stage: Stage } | undefined, limit: number, from?: string): Promise<StoredRow[]> {
  const { rows } = await tx.query<{ id: string; stage: Stage; row: Record<string, unknown> }>(
    `select t.entry_id as id, t.stage, ${from ? "t.row" : "to_jsonb(t) - 'cms_search'"} as row from ${quote(from ?? model.table)} t
     ${after ? "where (t.entry_id, t.stage) > ($1, $2)" : ""} order by t.entry_id, t.stage limit ${Math.max(1, Math.floor(limit))}`,
    after ? [after.id, after.stage] : [],
  );
  return rows.map((row) => ({ id: row.id, stage: row.stage, data: decodeRow(model, row.row) }));
}

/** Every row of a table, a batch at a time. */
export async function* eachRow(tx: Queryable, model: TableModel, batch = CONTENT_BATCH, from?: string): AsyncGenerator<StoredRow[]> {
  let after: { id: string; stage: Stage } | undefined;
  for (;;) {
    const rows = await readRowsAfter(tx, model, after, batch, from);
    if (rows.length === 0) return;
    yield rows;
    after = { id: rows.at(-1)!.id, stage: rows.at(-1)!.stage };
  }
}

/**
 * The one pass that rewrites stored content: a table a batch at a time, each row's new data written (or only those that
 * changed), and each row's reference index rebuilt from what it now holds (SAFE-6). The content pass and a migration's
 * data transforms both go through it. Returns how many rows were written.
 */
export async function rewriteRows(
  tx: Queryable,
  options: { read: TableModel; write: TableModel; next: (row: StoredRow) => Record<string, unknown>; refs: (data: Record<string, unknown>) => RefRow[]; changed?: (before: StoredRow, after: Record<string, unknown>) => boolean; from?: string; batch?: number },
): Promise<number> {
  let written = 0;
  for await (const rows of eachRow(tx, options.read, options.batch, options.from)) {
    const refs: { source: string; stage: string; site: string; path: string; position: number; target: string }[] = [];
    for (const row of rows) {
      const next = options.next(row);
      if (!options.changed || options.changed(row, next)) {
        await writeRow(tx, options.write, row.id, row.stage, next);
        written++;
      }
      for (const ref of options.refs(next)) refs.push({ source: row.id, stage: row.stage, ...ref });
    }
    // These rows' references, as the rewritten content has them.
    await tx.query(`delete from ${REFS} where (source_id, stage) in (select * from unnest($1::text[], $2::text[]))`, [rows.map((row) => row.id), rows.map((row) => row.stage)]);
    if (refs.length > 0) {
      await tx.query(
        `insert into ${REFS} (source_id, stage, site, path, position, target_id)
         select source, stage, site, path, position, target
         from jsonb_to_recordset($1::jsonb) as r(source text, stage text, site text, path text, position int, target text)`,
        [JSON.stringify(refs)],
      );
    }
  }
  return written;
}

/**
 * Applies one migration in a transaction: SQL first, then the data transforms, a batch at a time, over a copy of the
 * rows taken beforehand. With `config` (what `migrate` gives), each transformed row's references are rebuilt too.
 */
export async function applyMigration(db: Db, migration: Migration, options: { record?: boolean; config?: Pick<CmsConfig, "types" | "components"> } = {}): Promise<void> {
  await ensureMeta(db);
  await db.transaction(async (tx) => {
    const before = (await readMeta<Snapshot>(tx, SNAPSHOT_KEY)) ?? emptySnapshot();
    const oldName = (type: string) => migration.renames.types[type] ?? type;

    for (const [type, reasons] of Object.entries(migration.needsTransform)) {
      const model = modelOfSnapshot(before, oldName(type));
      if (!model || migration.transform?.[type]) continue;
      const { rows } = await tx.query(`select 1 from ${quote(model.table)} limit 1`);
      if (rows.length > 0) {
        throw new MigrationError(`Migration "${migration.id}" needs a data transform for "${type}": ${reasons.join("; ")}.`);
      }
    }

    // The rows as they were, kept in the database rather than in memory: the SQL may drop columns a transform reads.
    const pending: { type: string; copy: string; model: TableModel }[] = [];
    for (const type of Object.keys(migration.transform ?? {})) {
      const model = modelOfSnapshot(before, oldName(type));
      if (!model) continue;
      const copy = `cms_migrate_${pending.length}`;
      await tx.query(`create temp table ${copy} on commit drop as select entry_id, stage, to_jsonb(t) - 'cms_search' as row from ${quote(model.table)} t`);
      pending.push({ type, copy, model });
    }

    for (const statement of migration.sql) await tx.query(statement);

    for (const { type, copy, model: old } of pending) {
      const model = modelOfSnapshot(migration.snapshot, type);
      const transform = migration.transform?.[type];
      if (!model || !transform) continue;
      const config = options.config;
      await rewriteRows(tx, {
        read: old,
        from: copy,
        write: model,
        next: (row) => transform(renameKeys(row.data, migration.renames.fields[type])),
        refs: (data) => (config?.types.has(type) ? extractRefs(config as CmsConfig, type, data) : []),
      });
    }

    for (const type of migration.reindex ?? []) {
      const model = modelOfSnapshot(migration.snapshot, type);
      const config = options.config;
      if (!model || !config?.types.has(type)) continue;
      await rewriteRows(tx, { read: model, write: model, next: (row) => row.data, changed: () => false, refs: (data) => extractRefs(config as CmsConfig, type, data) });
    }

    // CHANGED-4: drafts that already equal their published version are cleared once, as the tables reach system 13.
    const current = options.config;
    if (current && before.system >= 1 && before.system < 13 && migration.snapshot.system >= 13) {
      for (const type of Object.keys(migration.snapshot.types)) {
        const model = modelOfSnapshot(migration.snapshot, type);
        if (model && current.types.has(type)) await clearUnchangedDrafts(tx, current, type, model);
      }
    }

    await writeMeta(tx, SNAPSHOT_KEY, migration.snapshot);
    if (options.record !== false) await tx.query(`insert into ${MIGRATIONS} (id) values ($1)`, [migration.id]);
  });
}

export interface MigrationStatus {
  applied: string[];
  /** Migration files that haven't been applied to this database. */
  pending: string[];
  /** True when the database's structure is exactly what the config describes. */
  inSync: boolean;
  /** True when the config has changes that no migration file covers yet. */
  needsGenerate: boolean;
}

export async function migrationStatus(db: Db, config: Pick<CmsConfig, "types" | "components" | "tokens">, migrations: readonly Migration[]): Promise<MigrationStatus> {
  const applied = await appliedMigrations(db);
  const wanted = snapshotOf(config);
  const latest = migrations.at(-1)?.snapshot ?? emptySnapshot();
  return {
    applied,
    pending: migrations.map((migration) => migration.id).filter((id) => !applied.includes(id)),
    inSync: sameSnapshot(await appliedSnapshot(db), wanted),
    needsGenerate: !sameSnapshot(latest, wanted),
  };
}

export class OutOfSyncError extends Error {}

/** Fails when the database's structure and the config disagree. Hosts call this on startup in development. */
export async function assertInSync(db: Db, config: Pick<CmsConfig, "types" | "components" | "tokens">, migrations: readonly Migration[] = []): Promise<void> {
  const status = await migrationStatus(db, config, migrations);
  if (status.inSync) return;
  const hint = status.pending.length > 0 ? `Pending migrations: ${status.pending.join(", ")}. Run "cms migrate".` : 'Run "cms migrate:generate", then "cms migrate".';
  throw new OutOfSyncError(`The database schema and cms.config.ts are out of sync. ${hint}`);
}
