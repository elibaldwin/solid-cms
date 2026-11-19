import type { AnyField } from "../schema/fields";
import type { TypeDef } from "../schema/types";

export type Stage = "draft" | "published";

export const ENTRIES = "cms_entries";
export const REFS = "cms_refs";
export const META = "cms_meta";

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
};

/** How a field is stored. Structured kinds are JSONB. A single reference is a text column with a foreign key. */
export const columnType = (field: AnyField): ColumnType => columnTypes[field.kind] ?? "jsonb";

export interface Column {
  field: string;
  name: string;
  type: ColumnType;
}

export const columnsOf = (def: TypeDef): Column[] =>
  Object.entries(def.fields).map(([field, fieldDef]) => ({ field, name: snake(field), type: columnType(fieldDef) }));
