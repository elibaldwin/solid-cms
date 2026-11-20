import type { AnyField, FieldMap } from "../schema/fields";

export type Stage = "draft" | "published";

export const ENTRIES = "cms_entries";
export const REFS = "cms_refs";
export const VERSIONS = "cms_versions";
export const META = "cms_meta";
export const MIGRATIONS = "cms_migrations";
export const PREFS = "cms_prefs";
export const REDIRECTS = "cms_redirects";
export const SCHEDULE = "cms_schedule";

export const snake = (name: string) => name.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
export const tableName = (typeName: string) => `cms_t_${snake(typeName)}`;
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
}

/** A content type as the storage layer sees it. Built from the live config or from a recorded snapshot. */
export interface TableModel {
  type: string;
  table: string;
  columns: Column[];
}

export const columnsOf = (def: { fields: FieldMap }): Column[] =>
  Object.entries(def.fields).map(([field, fieldDef]) => ({ field, name: snake(field), type: columnType(fieldDef), token: fieldDef.kind === "token" }));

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
