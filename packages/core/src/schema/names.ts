import type { AnyField, FieldMap } from "./fields";

export type Stage = "draft" | "published";

export const ENTRIES = "cms_entries";
export const REFS = "cms_refs";
export const VERSIONS = "cms_versions";
export const META = "cms_meta";
export const MIGRATIONS = "cms_migrations";
export const PREFS = "cms_prefs";
export const REDIRECTS = "cms_redirects";
export const SCHEDULE = "cms_schedule";
/** Where an import parks references and fragment placements until every entry is in (LOAD-1). Not part of the schema. */
export const IMPORT_REFS = "cms_import_refs";
export const IMPORT_CHECKS = "cms_import_checks";
export const IMPORT_COLUMNS = "cms_import_columns";
/** Where each imported entry came from, and what it was when imported: what a re-sync compares (SAFE-1). */
export const PROVENANCE = "cms_provenance";
/** The asset library's folders, kept on their own so an empty one stays (ASSET-10). */
export const FOLDERS = "cms_folders";
/** Tags waiting to be purged at a CDN, one row per target and tag (PURGE-2). */
export const PURGES = "cms_purges";
/** Each purge target's rate and how its calls have been going. */
export const PURGE_TARGETS = "cms_purge_targets";

const snake = (name: string) => name.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
/** The one mapping from names in the config to names in SQL (SAFE-9). `defineConfig` refuses names that collide in it. */
export const tableName = (typeName: string) => `cms_t_${snake(typeName)}`;
export const columnName = (field: string) => snake(field);
/** The columns every content table has, which no field may be stored as. */
export const SYSTEM_COLUMNS = ["entry_id", "stage", "cms_search"] as const;
export const quote = (identifier: string) => `"${identifier.replace(/"/g, '""')}"`;
export const literal = (value: string) => `'${value.replace(/'/g, "''")}'`;

export type ColumnType = "text" | "float8" | "boolean" | "date" | "timestamptz" | "jsonb" | "ref";

const columnTypes: Record<string, ColumnType> = {
  text: "text",
  select: "text",
  token: "text",
  number: "float8",
  boolean: "boolean",
  date: "date",
  datetime: "timestamptz",
  ref: "ref",
  external: "text",
};

/** How a field is stored. Structured kinds are JSONB. A single reference is a text column with a foreign key. */
export const columnType = (field: AnyField): ColumnType => columnTypes[field.kind] ?? "jsonb";

export interface Column {
  field: string;
  name: string;
  type: ColumnType;
  /** Token fields are stored as the bare token name. */
  token: boolean;
  /** How much the column's words count in full-text search: A for a title, B for other text, C for rich text. */
  search?: "A" | "B" | "C";
  /** A list of plain values, indexed for hasAny and hasAll (READ-2). */
  list?: boolean;
}

/** A content type as the storage layer sees it. Built from the live config or from a recorded snapshot. */
export interface TableModel {
  type: string;
  table: string;
  columns: Column[];
}

/** Fields whose words count most in search: a title or name. */
const TITLES = new Set(["title", "name", "label", "headline"]);
export const searchWeight = (field: string, kind: string): Column["search"] => (kind === "text" ? (TITLES.has(field) ? "A" : "B") : kind === "richText" ? "C" : undefined);

export const columnsOf = (def: { fields: FieldMap }): Column[] =>
  Object.entries(def.fields).map(([field, fieldDef]) => {
    const search = searchWeight(field, fieldDef.kind);
    return { field, name: columnName(field), type: columnType(fieldDef), token: fieldDef.kind === "token", ...(search ? { search } : {}) };
  });

/** The generated column holding each row's words for full-text search, on every content table that has text. */
export const SEARCH_COLUMN = "cms_search";

export const modelOf = (def: { name: string; fields: FieldMap }): TableModel => ({ type: def.name, table: tableName(def.name), columns: columnsOf(def) });

const casts: Record<ColumnType, string> = { text: "", ref: "", float8: "", boolean: "", date: "::date", timestamptz: "::timestamptz", jsonb: "::jsonb" };
/** The SQL placeholder for a column's value, with the cast its type needs. */
export const placeholder = (column: Column, index: number) => `$${index}${casts[column.type]}`;

export function encodeValue(column: Column, value: unknown): unknown {
  if (value === undefined || value === null) return null;
  if (column.type === "jsonb") return JSON.stringify(value);
  if (column.token) return (value as { token: string }).token;
  return value;
}

/** Turns a row read with `to_jsonb` back into stored field values. */
export function decodeRow(model: TableModel, row: Record<string, unknown>): Record<string, unknown> {
  const data: Record<string, unknown> = {};
  for (const column of model.columns) {
    const value = row[column.name];
    if (value === null || value === undefined) continue;
    data[column.field] = column.token ? { token: value } : value;
  }
  return data;
}

/** Whether a type has text to search: a column its search document reads. */
export const searchable = (fields: FieldMap) => modelOf({ name: "_", fields }).columns.some((column) => column.search);
