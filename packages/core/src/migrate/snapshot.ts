import type { CmsConfig } from "../schema/config";
import { isRef, type AnyField } from "../schema/fields";
import { searchWeight, columnType, columnName, tableName, type ColumnType, type TableModel } from "../schema/names";

export interface FieldSnapshot {
  kind: string;
  column: ColumnType;
  required: boolean;
  default?: unknown;
  target?: string;
  /** A list of plain values (tags, a multi-select), which a filter tests with hasAny or hasAll, and which is indexed for it (READ-2). */
  list?: true;
}

/** The structure a database was built for: enough of the config to tell what changed since. */
export interface Snapshot {
  /** Version of the built-in tables. 0 means none exist yet. */
  system: number;
  types: Record<string, { fields: Record<string, FieldSnapshot> }>;
  components: Record<string, { version: number }>;
  tokens: string[];
}

/** 1: entries, references and versions. 2: adds per-user preferences. 3: adds redirects, and an index on page paths. */
export const SYSTEM_VERSION = 16;
/** A multi-select, or a list of text, choices or numbers: what hasAny and hasAll test. */
const plainList = (field: AnyField) => {
  const of = field.kind === "array" ? (field as unknown as { of: AnyField }).of : undefined;
  return field.kind === "multiSelect" || (of !== undefined && !isRef(of) && columnType(of) !== "jsonb");
};
export const emptySnapshot = (): Snapshot => ({ system: 0, types: {}, components: {}, tokens: [] });

export function snapshotOf(config: Pick<CmsConfig, "types" | "components" | "tokens">): Snapshot {
  const snapshot: Snapshot = { system: SYSTEM_VERSION, types: {}, components: {}, tokens: Object.keys(config.tokens).sort() };
  for (const def of config.types.values()) {
    const fields: Record<string, FieldSnapshot> = {};
    for (const [name, field] of Object.entries(def.fields)) {
      fields[name] = {
        kind: field.kind,
        column: columnType(field),
        required: field.options.required === true,
        ...(field.options.default !== undefined ? { default: field.options.default } : {}),
        // Several target types are recorded as "a|b".
        ...(isRef(field) ? { target: field.targets.join("|") } : {}),
        ...(plainList(field) ? { list: true as const } : {}),
      };
    }
    snapshot.types[def.name] = { fields };
  }
  for (const def of config.components.values()) snapshot.components[def.name] = { version: def.version ?? 1 };
  return snapshot;
}

export const modelOfSnapshot = (snapshot: Snapshot, type: string): TableModel | undefined => {
  const fields = snapshot.types[type]?.fields;
  if (!fields) return undefined;
  return {
    type,
    table: tableName(type),
    columns: Object.entries(fields).map(([field, snap]) => {
      const search = searchWeight(field, snap.kind);
      return { field, name: columnName(field), type: snap.column, token: snap.kind === "token", ...(search ? { search } : {}), ...(snap.list ? { list: true } : {}) };
    }),
  };
};

export const modelsOf = (snapshot: Snapshot): TableModel[] => Object.keys(snapshot.types).map((type) => modelOfSnapshot(snapshot, type)!);

const sortKeys = (value: unknown): unknown =>
  Array.isArray(value)
    ? value.map(sortKeys)
    : typeof value === "object" && value !== null
      ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, sortKeys((value as Record<string, unknown>)[key])]))
      : value;

export const sameSnapshot = (a: Snapshot, b: Snapshot) => JSON.stringify(sortKeys(a)) === JSON.stringify(sortKeys(b));
