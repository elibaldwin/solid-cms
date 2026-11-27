import { generateDrizzleJson, generateMigration } from "drizzle-kit/api";
import type { CmsConfig } from "../schema/config";
import { ASSET_TYPE } from "../schema/fields";
import { ENTRIES, FOLDERS, REDIRECTS, REFS, literal, quote, columnName, tableName } from "../schema/names";
import { buildTables, fkName, indexName, pkName } from "./tables";
import { searchStatements } from "./search";
import { modelsOf, sameSnapshot, snapshotOf, type FieldSnapshot, type Snapshot } from "./snapshot";

/** New name to old name, for types and for the fields of each type. */
export interface Renames {
  types: Record<string, string>;
  fields: Record<string, Record<string, string>>;
}

export interface MigrationPlan {
  /** False when the config matches the snapshot. */
  changed: boolean;
  sql: string[];
  renames: Renames;
  /** Changes that lose data. */
  destructive: string[];
  /** Per type, why existing rows can't simply be kept. Such a type needs a data transform if it has rows. */
  needsTransform: Record<string, string[]>;
  /** The structure after this migration. */
  snapshot: Snapshot;
}

export class DestructiveChangeError extends Error {
  constructor(readonly changes: string[]) {
    super(`This change loses data and needs explicit acknowledgement: ${changes.join("; ")}.`);
  }
}

function sqlLiteral(field: FieldSnapshot): string | undefined {
  const value = field.default;
  if (value === undefined || value === null) return undefined;
  if (field.column === "jsonb") return `${literal(JSON.stringify(value))}::jsonb`;
  if (field.kind === "token") return literal((value as { token: string }).token);
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return literal(String(value));
}

/**
 * Works out the SQL that takes a database from `previous` to what `config` describes.
 * drizzle-kit produces the plain DDL. Renames, data-losing changes and backfills are handled here,
 * because a schema differ alone can't tell a rename from a drop and an add.
 */
export async function planMigration(
  config: Pick<CmsConfig, "types" | "components" | "tokens">,
  previous: Snapshot,
  options: { allowDestructive?: boolean } = {},
): Promise<MigrationPlan> {
  const current = snapshotOf(config);
  const before: Snapshot = structuredClone(previous);
  const renames: Renames = { types: {}, fields: {} };
  const sql: string[] = [];
  const destructive: string[] = [];
  const needsTransform: Record<string, string[]> = {};
  const need = (type: string, reason: string) => (needsTransform[type] ??= []).push(reason);

  for (const def of config.types.values()) {
    const old = def.renamedFrom;
    if (!old || !before.types[old] || before.types[def.name]) continue;
    renames.types[def.name] = old;
    const from = tableName(old);
    const to = tableName(def.name);
    sql.push(`ALTER TABLE ${quote(from)} RENAME TO ${quote(to)}`);
    sql.push(`ALTER TABLE ${quote(to)} RENAME CONSTRAINT ${quote(pkName(from))} TO ${quote(pkName(to))}`);
    sql.push(`ALTER TABLE ${quote(to)} RENAME CONSTRAINT ${quote(fkName(from, "entry_id"))} TO ${quote(fkName(to, "entry_id"))}`);
    for (const [field, snap] of Object.entries(before.types[old].fields)) {
      if (snap.column !== "ref") continue;
      sql.push(`ALTER TABLE ${quote(to)} RENAME CONSTRAINT ${quote(fkName(from, columnName(field)))} TO ${quote(fkName(to, columnName(field)))}`);
      sql.push(`ALTER INDEX ${quote(indexName(from, columnName(field)))} RENAME TO ${quote(indexName(to, columnName(field)))}`);
    }
    sql.push(`UPDATE ${ENTRIES} SET type = ${literal(def.name)} WHERE type = ${literal(old)}`);
    sql.push(
      `UPDATE ${REFS} SET site = ${literal(def.name)} || substr(site, ${old.length + 1}) WHERE left(site, ${old.length + 1}) = ${literal(`${old}.`)}`,
    );
    for (const type of Object.values(before.types)) {
      for (const field of Object.values(type.fields)) {
        if (field.target) field.target = field.target.split("|").map((name) => (name === old ? def.name : name)).join("|");
      }
    }
    before.types[def.name] = before.types[old];
    delete before.types[old];
  }

  for (const def of config.types.values()) {
    const existing = before.types[def.name];
    if (!existing) continue;
    for (const [name, field] of Object.entries(def.fields)) {
      const old = field.options.renamedFrom as string | undefined;
      const snap = old ? existing.fields[old] : undefined;
      if (!old || !snap || existing.fields[name]) continue;
      (renames.fields[def.name] ??= {})[name] = old;
      const table = tableName(def.name);
      sql.push(`ALTER TABLE ${quote(table)} RENAME COLUMN ${quote(columnName(old))} TO ${quote(columnName(name))}`);
      if (snap.column === "ref") {
        sql.push(`ALTER TABLE ${quote(table)} RENAME CONSTRAINT ${quote(fkName(table, columnName(old)))} TO ${quote(fkName(table, columnName(name)))}`);
        sql.push(`ALTER INDEX ${quote(indexName(table, columnName(old)))} RENAME TO ${quote(indexName(table, columnName(name)))}`);
      }
      const oldSite = `${def.name}.${old}`;
      sql.push(
        `UPDATE ${REFS} r SET path = ${literal(name)} || substr(r.path, ${old.length + 1}), site = ${literal(`${def.name}.${name}`)} || substr(r.site, ${oldSite.length + 1}) FROM ${ENTRIES} e WHERE e.id = r.source_id AND e.type = ${literal(def.name)} AND (r.path = ${literal(old)} OR left(r.path, ${old.length + 1}) IN (${literal(`${old}.`)}, ${literal(`${old}/`)}))`,
      );
      existing.fields[name] = snap;
      delete existing.fields[old];
    }
  }

  for (const [type, existing] of Object.entries(before.types)) {
    const next = current.types[type];
    // Drops are written here and removed from `before`, so drizzle-kit only ever sees additions.
    // Shown a drop and an add together, it stops to ask interactively whether they are a rename.
    if (!next) {
      destructive.push(`type "${type}" is removed, with all its entries`);
      // What points at them goes from the reference index first: a reference to an entry keeps it from being deleted.
      sql.push(`DELETE FROM ${REFS} WHERE target_id IN (SELECT id FROM ${ENTRIES} WHERE type = ${literal(type)})`);
      sql.push(`DELETE FROM ${ENTRIES} WHERE type = ${literal(type)}`);
      sql.push(`DROP TABLE ${quote(tableName(type))}`);
      delete before.types[type];
      continue;
    }
    for (const [field, snap] of Object.entries(existing.fields)) {
      const after = next.fields[field];
      if (after && after.column === snap.column) continue;
      if (!after) destructive.push(`field "${type}.${field}" is removed`);
      else {
        // A changed column type is a drop and an add, not an in-place change that could fail on a cast.
        destructive.push(`field "${type}.${field}" changes storage from ${snap.column} to ${after.column}`);
        need(type, `"${field}" changes from ${snap.kind} to ${after.kind}`);
      }
      sql.push(`ALTER TABLE ${quote(tableName(type))} DROP COLUMN ${quote(columnName(field))}`);
      delete existing.fields[field];
    }
    for (const [field, after] of Object.entries(next.fields)) {
      if (!existing.fields[field] && after.required && after.default === undefined) need(type, `new required field "${field}" has no default`);
    }
  }
  if (destructive.length > 0 && !options.allowDestructive) throw new DestructiveChangeError(destructive);

  // The trigram indexes of version 11 need their operator class (FILTER-7).
  if (before.system < 11 && current.system >= 11) sql.push("CREATE EXTENSION IF NOT EXISTS pg_trgm");
  const ddl = await generateMigration(
    generateDrizzleJson(buildTables(modelsOf(before), before.system)),
    generateDrizzleJson(buildTables(modelsOf(current), current.system)),
  );
  sql.push(...ddl.map((statement) => statement.trim().replace(/;$/, "")));
  // Every redirect before version 10 was left by a page that moved.
  if (before.system >= 3 && before.system < 10 && current.system >= 10) sql.push(`UPDATE ${REDIRECTS} SET made_by = 'move'`);
  // From version 12 a folder is kept on its own: each one an asset is filed in, and each folder above it, is one from the
  // start. The assets themselves aren't touched.
  if (before.system < 12 && current.system >= 12 && before.types[ASSET_TYPE]?.fields.folder) {
    const folder = `a.${quote(columnName("folder"))}`;
    sql.push(
      `INSERT INTO ${FOLDERS} (path) SELECT DISTINCT array_to_string((string_to_array(${folder}, '/'))[1:n], '/') FROM ${quote(tableName(ASSET_TYPE))} a, generate_series(1, coalesce(array_length(string_to_array(${folder}, '/'), 1), 0)) n WHERE ${folder} <> '' ON CONFLICT DO NOTHING`,
    );
  }

  for (const [type, existing] of Object.entries(before.types)) {
    for (const [field, after] of Object.entries(current.types[type]?.fields ?? {})) {
      const value = existing.fields[field] ? undefined : sqlLiteral(after);
      if (value) sql.push(`UPDATE ${quote(tableName(type))} SET ${quote(columnName(field))} = ${value} WHERE ${quote(columnName(field))} IS NULL`);
    }
  }

  // Search columns are written here, not diffed: one depends on the columns it reads, so it goes first and comes back last.
  const search = searchStatements(modelsOf(previous), previous.system, modelsOf(current), current.system, renames);
  sql.unshift(...search.first);
  sql.push(...search.last);

  return { changed: !sameSnapshot(previous, current), sql, renames, destructive, needsTransform, snapshot: current };
}
