import type { Db, Queryable } from "../db/types";
import type { CmsConfig } from "../schema/config";
import { META, MIGRATIONS, decodeRow, encodeValue, placeholder, quote, type Stage, type TableModel } from "../storage/names";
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

/** One page of a table's rows, after a row (by entry id and stage), so that a pass over a large table holds a page at a time. */
export async function readRowsAfter(tx: Queryable, model: TableModel, after: { id: string; stage: Stage } | undefined, limit: number): Promise<{ id: string; stage: Stage; data: Record<string, unknown> }[]> {
  const { rows } = await tx.query<{ id: string; stage: Stage; row: Record<string, unknown> }>(
    `select t.entry_id as id, t.stage, to_jsonb(t) - 'cms_search' as row from ${quote(model.table)} t
     ${after ? "where (t.entry_id, t.stage) > ($1, $2)" : ""} order by t.entry_id, t.stage limit ${Math.max(1, Math.floor(limit))}`,
    after ? [after.id, after.stage] : [],
  );
  return rows.map((row) => ({ id: row.id, stage: row.stage, data: decodeRow(model, row.row) }));
}

export async function readRows(tx: Queryable, model: TableModel): Promise<{ id: string; stage: Stage; data: Record<string, unknown> }[]> {
  const { rows } = await tx.query<{ id: string; stage: Stage; row: Record<string, unknown> }>(
    `select t.entry_id as id, t.stage, to_jsonb(t) - 'cms_search' as row from ${quote(model.table)} t order by t.entry_id, t.stage`,
  );
  return rows.map((row) => ({ id: row.id, stage: row.stage, data: decodeRow(model, row.row) }));
}

/** Applies one migration in a transaction: SQL first, then the data transforms over the rows read beforehand. */
export async function applyMigration(db: Db, migration: Migration, options: { record?: boolean } = {}): Promise<void> {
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

    const pending: { type: string; rows: Awaited<ReturnType<typeof readRows>> }[] = [];
    for (const type of Object.keys(migration.transform ?? {})) {
      const model = modelOfSnapshot(before, oldName(type));
      if (model) pending.push({ type, rows: await readRows(tx, model) });
    }

    for (const statement of migration.sql) await tx.query(statement);

    for (const { type, rows } of pending) {
      const model = modelOfSnapshot(migration.snapshot, type);
      const transform = migration.transform?.[type];
      if (!model || !transform) continue;
      for (const row of rows) await writeRow(tx, model, row.id, row.stage, transform(renameKeys(row.data, migration.renames.fields[type])));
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
