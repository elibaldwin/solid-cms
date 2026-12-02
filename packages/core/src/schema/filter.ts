import type { CmsConfig } from "./config";
import { ASSET_TYPE, choicesFromOf, isRef, type AnyField } from "./fields";

/**
 * Filters for the editor's lists (FILTER-1, FILTER-2): conditions on a type's fields, or on what every entry has, combined
 * with "all of" or "any of", one level of nesting deep. One model for the list, the server's query and the address.
 */
export type ColumnKind = "text" | "number" | "date" | "boolean" | "choice" | "reference" | "relation";
export type FilterOp = "contains" | "is" | "startsWith" | "empty" | "before" | "after" | "between" | "anyOf";
export type FilterValue = string | number | boolean | readonly string[];

export interface FilterCondition {
  column: string;
  op: FilterOp;
  value?: FilterValue;
  /** The end of a "between". */
  to?: string | number;
}
export interface Filter {
  match: "all" | "any";
  items: readonly (FilterCondition | Filter)[];
}

/** What every entry has. */
export const STATUS_COLUMN = "$status";
export const UPDATED_COLUMN = "$updatedAt";
export const PUBLISHED_COLUMN = "$publishedAt";
/** A page's type, for the list of every page. */
export const PAGE_TYPE_COLUMN = "$type";
export const STATUSES = ["draft", "published", "changed"] as const;
/**
 * What refers to what, from the reference index (REF-1, REF-2): entries that refer to a chosen one anywhere in them, a
 * block's reference included ("References"), and entries a chosen one refers to ("Referenced by"). A reference counts in
 * the draft or the published version.
 */
export const USES_COLUMN = "$uses";
export const USED_BY_COLUMN = "$usedBy";
/**
 * What the asset library filters by besides an asset's own fields (ASSET-8): the kind of file, from its type; whether
 * anything uses it; whether it has alt text; and when it was added.
 */
export const KIND_COLUMN = "$kind";
export const IN_USE_COLUMN = "$inUse";
export const HAS_ALT_COLUMN = "$hasAlt";
export const CREATED_COLUMN = "$createdAt";
export const ASSET_KINDS = ["image", "video", "audio", "document", "other"] as const;
/** The asset fields a library filters by: not its address, storage key or focal point. */
const ASSET_FIELDS = ["filename", "mime", "size", "width", "height", "folder", "alt", "credit", "license"];

/** How a column is stored, which decides how it is compared. */
export type ColumnStore = "text" | "float8" | "boolean" | "date" | "timestamptz" | "ref" | "refs" | "list" | "entry";

export interface ListColumn {
  name: string;
  kind: ColumnKind;
  store: ColumnStore;
  /** The field, for a column that is one. */
  field?: AnyField;
  choices?: readonly string[];
  /** The types a reference may point at. */
  targets?: readonly string[];
}

/** The comparisons each kind of column offers (FILTER-1). */
export const COMPARISONS: Record<ColumnKind, readonly FilterOp[]> = {
  text: ["contains", "is", "startsWith", "empty"],
  number: ["is", "before", "after", "between", "empty"],
  date: ["is", "before", "after", "between", "empty"],
  boolean: ["is"],
  choice: ["anyOf"],
  reference: ["anyOf", "empty"],
  relation: ["anyOf"],
};

/** Whether a list can be ordered by a column (SMALL-4): not by what refers to what, a reference or a list of values. */
export const canSort = (column: ListColumn): boolean => column.kind !== "relation" && column.kind !== "reference" && column.store !== "list";

export const isFilterGroup = (item: FilterCondition | Filter): item is Filter => "items" in item;
export const emptyFilter = (): Filter => ({ match: "all", items: [] });

function fieldColumn(name: string, field: AnyField): ListColumn | undefined {
  if (field.kind === "text") return { name, kind: "text", store: "text", field };
  if (field.kind === "number") return { name, kind: "number", store: "float8", field };
  if (field.kind === "date") return { name, kind: "date", store: "date", field };
  if (field.kind === "datetime") return { name, kind: "date", store: "timestamptz", field };
  if (field.kind === "boolean") return { name, kind: "boolean", store: "boolean", field };
  // Choices taken from other entries have no list of their own to offer: one filters as text, several not at all.
  if (field.kind === "select" && choicesFromOf(field)) return { name, kind: "text", store: "text", field };
  if (field.kind === "multiSelect" && choicesFromOf(field)) return undefined;
  if (field.kind === "select") return { name, kind: "choice", store: "text", field, choices: (field as unknown as { choices: readonly string[] }).choices };
  if (field.kind === "multiSelect") return { name, kind: "choice", store: "list", field, choices: (field as unknown as { choices: readonly string[] }).choices };
  if (isRef(field) && !field.targets.includes(ASSET_TYPE)) return { name, kind: "reference", store: field.kind === "ref" ? "ref" : "refs", field, targets: field.targets };
  return undefined;
}

/**
 * The columns a list of these types can filter by: the fields they all have alike, and what every entry has. Rich text,
 * JSON, blocks and the like aren't columns. The list of every page adds the page's type.
 */
/** The most rows a list is given at a time (TABLE-3): the server refuses more. */
export const MAX_PAGE_SIZE = 200;

export function listColumns(config: Pick<CmsConfig, "types">, types: readonly string[], options: { pages?: boolean } = {}): ListColumn[] {
  const defs = types.map((type) => config.types.get(type)).filter((def) => def !== undefined);
  const fields: ListColumn[] = [];
  for (const [name, field] of Object.entries(defs[0]?.fields ?? {})) {
    const column = fieldColumn(name, field);
    if (!column) continue;
    const alike = defs.every((def) => {
      const other = def.fields[name];
      return other !== undefined && fieldColumn(name, other)?.store === column.store;
    });
    if (alike) fields.push(column);
  }
  // An asset is published as it is uploaded, so its list has no status: it has what files have instead.
  if (types.length === 1 && types[0] === ASSET_TYPE)
    return [
      ...fields.filter((column) => ASSET_FIELDS.includes(column.name)),
      { name: KIND_COLUMN, kind: "choice", store: "entry", choices: ASSET_KINDS },
      { name: IN_USE_COLUMN, kind: "boolean", store: "entry" },
      { name: HAS_ALT_COLUMN, kind: "boolean", store: "entry" },
      { name: CREATED_COLUMN, kind: "date", store: "entry" },
      { name: UPDATED_COLUMN, kind: "date", store: "entry" },
    ];
  return [
    ...fields,
    { name: STATUS_COLUMN, kind: "choice", store: "entry", choices: STATUSES },
    { name: UPDATED_COLUMN, kind: "date", store: "entry" },
    { name: PUBLISHED_COLUMN, kind: "date", store: "entry" },
    ...(options.pages ? [{ name: PAGE_TYPE_COLUMN, kind: "choice" as const, store: "entry" as const, choices: types }] : []),
    ...[USES_COLUMN, USED_BY_COLUMN].map((name) => ({ name, kind: "relation" as const, store: "entry" as const, targets: [...config.types.keys()] })),
  ];
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const valid = (column: ListColumn, value: unknown): boolean => {
  if (column.kind === "number") return typeof value === "number" && Number.isFinite(value);
  if (column.kind === "date") return typeof value === "string" && DAY.test(value) && !Number.isNaN(Date.parse(value));
  if (column.kind === "boolean") return typeof value === "boolean";
  if (column.kind === "choice" || column.kind === "reference" || column.kind === "relation")
    return Array.isArray(value) && value.length > 0 && value.every((each) => typeof each === "string" && each !== "" && (!column.choices || column.choices.includes(each)));
  return typeof value === "string" && value !== "";
};

/** A condition as words for a person: what the list says it left out. */
export const describeCondition = (condition: Partial<FilterCondition>): string =>
  `${condition.column ?? "?"} ${condition.op ?? "?"}${condition.value === undefined ? "" : ` ${Array.isArray(condition.value) ? condition.value.join(", ") : String(condition.value)}`}${condition.to === undefined ? "" : ` and ${condition.to}`}`;

/**
 * A filter kept to what these columns can do: a condition on a column that doesn't exist (a field since removed), with a
 * comparison its kind hasn't, or with a value that isn't one, is left out and named in `dropped`. Nesting deeper than
 * one level is too, and a group left empty goes.
 */
export function checkFilter(columns: readonly ListColumn[], filter: Filter): { filter: Filter; dropped: string[] } {
  const dropped: string[] = [];
  const byName = new Map(columns.map((column) => [column.name, column]));
  const condition = (item: FilterCondition): FilterCondition | undefined => {
    const column = byName.get(item.column);
    const ok =
      column !== undefined &&
      COMPARISONS[column.kind].includes(item.op) &&
      (item.op === "empty" || valid(column, item.value)) &&
      (item.op !== "between" || valid(column, item.to));
    if (!ok) {
      dropped.push(describeCondition(item));
      return undefined;
    }
    return { column: item.column, op: item.op, ...(item.op === "empty" ? {} : { value: item.value }), ...(item.op === "between" ? { to: item.to } : {}) };
  };
  const group = (given: Filter, depth: number): Filter => ({
    match: given.match === "any" ? "any" : "all",
    items: given.items.flatMap((item): (FilterCondition | Filter)[] => {
      if (!isFilterGroup(item)) {
        const kept = condition(item);
        return kept ? [kept] : [];
      }
      if (depth >= 1) {
        dropped.push("a group inside a group");
        return [];
      }
      const inner = group(item, depth + 1);
      return inner.items.length > 0 ? [inner] : [];
    }),
  });
  return { filter: group(filter, 0), dropped };
}

/** Every condition of a filter, its groups' too. */
export const conditionsOf = (filter: Filter): FilterCondition[] => filter.items.flatMap((item) => (isFilterGroup(item) ? conditionsOf(item) : [item]));

// The address form (URL-1, URL-3). A condition reads "column.op:value", as in `f=title.contains:mug`, `f=price.between:10..20`,
// `f=$status.anyOf:draft,changed` or `f=summary.empty`; a group is `any(…;…)` or `all(…;…)`. Only the characters that
// separate the parts are escaped in a value, so a simple filter reads as it was meant.
const SEPARATORS = /[%,;()]/g;
const escapeValue = (value: string) => value.replace(SEPARATORS, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")}`);
const unescapeValue = (value: string) => value.replace(/%(25|2C|3B|28|29)/gi, (_, hex: string) => String.fromCharCode(Number.parseInt(hex, 16)));

function encodeCondition(condition: FilterCondition): string {
  const head = `${condition.column}.${condition.op}`;
  if (condition.op === "empty") return head;
  const value = condition.value;
  const text = Array.isArray(value) ? value.map((each) => escapeValue(each)).join(",") : escapeValue(String(value));
  return `${head}:${text}${condition.op === "between" ? `..${escapeValue(String(condition.to))}` : ""}`;
}

/** A filter as the address's `f` parameters, one for each item, and whether any of them is enough. */
export function encodeFilter(filter: Filter): { f: string[]; match?: "any" } {
  const item = (each: FilterCondition | Filter): string => (isFilterGroup(each) ? `${each.match}(${each.items.map(item).join(";")})` : encodeCondition(each));
  return { f: filter.items.map(item), ...(filter.match === "any" ? { match: "any" as const } : {}) };
}

function decodeCondition(text: string, columns: ReadonlyMap<string, ListColumn>): FilterCondition | undefined {
  const match = /^([^.:]+)\.([A-Za-z]+)(?::([^]*))?$/.exec(text);
  if (!match) return undefined;
  const [, name, op, raw] = match as unknown as [string, string, FilterOp, string | undefined];
  const column = columns.get(name);
  if (op === "empty" || raw === undefined) return { column: name, op };
  const scalar = (part: string): string | number | boolean => {
    const value = unescapeValue(part);
    if (column?.kind === "number") return value.trim() === "" ? Number.NaN : Number(value);
    if (column?.kind === "boolean") return value === "true" ? true : value === "false" ? false : value;
    return value;
  };
  if (op === "anyOf") return { column: name, op, value: raw.split(",").map(unescapeValue) };
  if (op === "between") {
    const [from = "", to = ""] = raw.split("..");
    return { column: name, op, value: scalar(from) as string | number, to: scalar(to) as string | number };
  }
  return { column: name, op, value: scalar(raw) };
}

/** Splits a group's inside at its own semicolons, not those of a group inside it. */
function splitItems(inside: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < inside.length; index++) {
    const character = inside[index];
    if (character === "(") depth++;
    else if (character === ")") depth--;
    else if (character === ";" && depth === 0) {
      parts.push(inside.slice(start, index));
      start = index + 1;
    }
  }
  parts.push(inside.slice(start));
  return parts.filter((part) => part !== "");
}

/**
 * Reads the address's filter back. What can't be read, or names a column these don't have, is left out and named in
 * `dropped`, so a list opened from an old address shows what it still can and says what it couldn't (URL-3).
 */
export function decodeFilter(columns: readonly ListColumn[], f: readonly string[], match?: string | null): { filter: Filter; dropped: string[] } {
  const byName = new Map(columns.map((column) => [column.name, column]));
  const unreadable: string[] = [];
  const item = (text: string): FilterCondition | Filter | undefined => {
    const group = /^(a(?:ll|ny))\(([^]*)\)$/.exec(text);
    if (group) return { match: group[1] as "all" | "any", items: splitItems(group[2]!).map(item).filter((each) => each !== undefined) };
    const condition = decodeCondition(text, byName);
    if (!condition) unreadable.push(text);
    return condition;
  };
  const parsed: Filter = { match: match === "any" ? "any" : "all", items: f.map(item).filter((each) => each !== undefined) };
  const checked = checkFilter(columns, parsed);
  return { filter: checked.filter, dropped: [...unreadable, ...checked.dropped] };
}
