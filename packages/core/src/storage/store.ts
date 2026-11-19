import type { Db, Queryable } from "../db/types";
import { refSites, type CmsConfig } from "../schema/config";
import type { TypeDef } from "../schema/types";
import { ValidationError, validateEntry, type Issue } from "../schema/validate";
import { ENTRIES, REFS, columnsOf, quote, tableName, type Column, type Stage } from "./names";
import { extractRefs, type RefRow } from "./refs";

export interface StoredEntry {
  id: string;
  type: string;
  /** The stage the data was read from. */
  stage: Stage;
  published: boolean;
  data: Record<string, unknown>;
}

export interface Usage {
  /** The entry holding the reference. */
  id: string;
  type: string;
  stage: Stage;
  path: string;
}

export class NotFoundError extends Error {}

/** Thrown when an operation would leave a reference dangling. `usages` says where the entry is used. */
export class ReferencedError extends Error {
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
  constructor(
    readonly id: string,
    readonly unpublished: { path: string; target: string }[],
  ) {
    super(`Cannot publish "${id}": ${unpublished.map((ref) => `${ref.path} points at unpublished entry "${ref.target}"`).join("; ")}.`);
  }
}

const cast: Record<Column["type"], string> = { text: "", ref: "", float8: "", boolean: "", date: "::date", timestamptz: "::timestamptz", jsonb: "::jsonb" };

function toDb(column: Column, def: TypeDef, value: unknown): unknown {
  if (value === undefined || value === null) return null;
  if (column.type === "jsonb") return JSON.stringify(value);
  if (def.fields[column.field]?.kind === "token") return (value as { token: string }).token;
  return value;
}

function fromDb(def: TypeDef, row: Record<string, unknown>): Record<string, unknown> {
  const data: Record<string, unknown> = {};
  for (const column of columnsOf(def)) {
    const value = row[column.name];
    if (value === null || value === undefined) continue;
    data[column.field] = def.fields[column.field]?.kind === "token" ? { token: value } : value;
  }
  return data;
}

export interface Store {
  create(type: string, data: Record<string, unknown>, options?: { id?: string }): Promise<string>;
  save(id: string, data: Record<string, unknown>): Promise<void>;
  /** Returns false when there was nothing new to publish. */
  publish(id: string): Promise<boolean>;
  unpublish(id: string): Promise<void>;
  delete(id: string): Promise<void>;
  get(id: string, stage?: Stage): Promise<StoredEntry | null>;
  /** Every entry of a type, each as its draft if it has one, else as published. */
  list(type: string): Promise<StoredEntry[]>;
  whereUsed(id: string): Promise<Usage[]>;
}

export function createStore(config: CmsConfig, db: Db): Store {
  const expectedTarget = new Map(refSites(config).map((site) => [site.id, site.field.target]));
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
      const wanted = expectedTarget.get(ref.site);
      if (!actual) issues.push({ path: ref.path, message: `references missing entry "${ref.target}"` });
      else if (wanted && actual !== wanted) issues.push({ path: ref.path, message: `must reference a ${wanted}, not a ${actual}` });
    }
    return issues;
  }

  async function writeDraft(tx: Queryable, def: TypeDef, id: string, data: Record<string, unknown>): Promise<void> {
    const refs = extractRefs(config, def.name, data);
    const issues = [...validateEntry(config, def.name, data), ...(await checkTargets(tx, refs))];
    if (issues.length > 0) throw new ValidationError(issues);

    const columns = columnsOf(def);
    const names = ["entry_id", "stage", ...columns.map((column) => quote(column.name))];
    const values = ["$1", "'draft'", ...columns.map((column, index) => `$${index + 2}${cast[column.type]}`)];
    const updates = columns.map((column) => `${quote(column.name)} = excluded.${quote(column.name)}`);
    await tx.query(
      `insert into ${quote(tableName(def.name))} (${names.join(", ")}) values (${values.join(", ")})
       on conflict (entry_id, stage) do ${updates.length > 0 ? `update set ${updates.join(", ")}` : "nothing"}`,
      [id, ...columns.map((column) => toDb(column, def, data[column.field]))],
    );
    await tx.query(`delete from ${REFS} where source_id = $1 and stage = 'draft'`, [id]);
    if (refs.length > 0) {
      await tx.query(
        `insert into ${REFS} (source_id, stage, site, path, position, target_id)
         select $1, 'draft', site, path, position, target from jsonb_to_recordset($2::jsonb) as r(site text, path text, position int, target text)`,
        [id, JSON.stringify(refs)],
      );
    }
    await tx.query(`update ${ENTRIES} set updated_at = now() where id = $1`, [id]);
  }

  async function readRow(tx: Queryable, def: TypeDef, id: string, stage: Stage): Promise<{ stage: Stage; row: Record<string, unknown> } | undefined> {
    const { rows } = await tx.query<{ stage: Stage; row: Record<string, unknown> }>(
      `select t.stage, to_jsonb(t) as row from ${quote(tableName(def.name))} t
       where t.entry_id = $1 ${stage === "published" ? "and t.stage = 'published'" : ""}
       order by (t.stage = 'draft') desc limit 1`,
      [id],
    );
    return rows[0];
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
        await writeDraft(tx, def, id, data);
        return id;
      });
    },

    save(id, data) {
      return db.transaction(async (tx) => writeDraft(tx, await entryType(tx, id), id, data));
    },

    publish(id) {
      return db.transaction(async (tx) => {
        const def = await entryType(tx, id);
        const draft = await readRow(tx, def, id, "draft");
        if (!draft || draft.stage !== "draft") return false;
        const issues = validateEntry(config, def.name, fromDb(def, draft.row));
        if (issues.length > 0) throw new ValidationError(issues);

        const { rows: unpublished } = await tx.query<{ path: string; target: string }>(
          `select r.path, r.target_id as target from ${REFS} r join ${ENTRIES} e on e.id = r.target_id
           where r.source_id = $1 and r.stage = 'draft' and r.target_id <> $1 and e.published_at is null order by r.path`,
          [id],
        );
        if (unpublished.length > 0) throw new PublishBlockedError(id, unpublished);

        const table = quote(tableName(def.name));
        await tx.query(`delete from ${table} where entry_id = $1 and stage = 'published'`, [id]);
        await tx.query(`update ${table} set stage = 'published' where entry_id = $1 and stage = 'draft'`, [id]);
        await tx.query(`delete from ${REFS} where source_id = $1 and stage = 'published'`, [id]);
        await tx.query(`update ${REFS} set stage = 'published' where source_id = $1 and stage = 'draft'`, [id]);
        await tx.query(`update ${ENTRIES} set published_at = now(), updated_at = now() where id = $1`, [id]);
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
      const { rows } = await db.query<{ type: string; published: boolean }>(
        `select type, published_at is not null as published from ${ENTRIES} where id = $1`,
        [id],
      );
      if (!rows[0]) return null;
      const def = typeOf(rows[0].type);
      const found = await readRow(db, def, id, stage);
      if (!found) return null;
      return { id, type: def.name, stage: found.stage, published: rows[0].published, data: fromDb(def, found.row) };
    },

    async list(type) {
      const def = typeOf(type);
      const { rows } = await db.query<{ id: string; stage: Stage; published: boolean; row: Record<string, unknown> }>(
        `select distinct on (t.entry_id) t.entry_id as id, t.stage, e.published_at is not null as published, to_jsonb(t) as row
         from ${quote(tableName(type))} t join ${ENTRIES} e on e.id = t.entry_id
         order by t.entry_id, (t.stage = 'draft') desc`,
      );
      return rows.map((row) => ({ id: row.id, type, stage: row.stage, published: row.published, data: fromDb(def, row.row) }));
    },

    whereUsed: (id) => usages(db, id),
  };
}
