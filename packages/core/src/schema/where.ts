import { isRef, type AnyField, type QueryCondition, type QueryList_, type QueryReferences, type QueryValue, type QueryWhere } from "./fields";
import { columnType } from "./names";
import type { CmsConfig } from "./config";

type Config = Pick<CmsConfig, "types" | "components">;

/** The operators of the query language: comparisons on a value, and on a list. */
export const VALUE_OPERATORS = ["eq", "ne", "gt", "gte", "lt", "lte", "contains", "has"] as const;
export const LIST_OPERATORS = ["in", "hasAny", "hasAll"] as const;
export type Operator = (typeof VALUE_OPERATORS)[number] | (typeof LIST_OPERATORS)[number];

/**
 * A where, checked against the schema and parsed into one tree (ONE-1): what `cms.find` and query props both compile.
 * A test is on a field of the entry the path ends at, each step before it a reference.
 */
export type Cond =
  | { kind: "all"; items: Cond[] }
  | { kind: "any"; items: Cond[] }
  | { kind: "test"; path: Step[]; field: string; on: AnyField | undefined; op: Operator; value: QueryValue | QueryList_ }
  | { kind: "references"; type: string; components: readonly string[]; where: Cond };

/** One step through a reference field: from an entry of `from` to one of `to`. */
export interface Step {
  from: string;
  field: string;
  /** "ref" is a column; "refs" a list kept in the reference index. */
  via: "ref" | "refs";
  to: string;
}

export const isSource = (value: unknown): value is { prop: string } | { url: string } | { page: string } =>
  typeof value === "object" && value !== null && !Array.isArray(value) && ("prop" in value || "url" in value || "page" in value);

const isOperators = (condition: QueryCondition): condition is Exclude<QueryCondition, QueryValue> => typeof condition === "object" && condition !== null && !isSource(condition);

/** A condition's comparisons: a bare value is equality. */
export const comparisons = (condition: QueryCondition): [string, QueryValue | QueryList_][] =>
  isOperators(condition) ? (Object.entries(condition).filter(([, value]) => value !== undefined) as [string, QueryValue | QueryList_][]) : [["eq", condition]];

const LOGIC = new Set(["$and", "$or", "$references"]);

/**
 * Parses a where over a type, checking it against the schema: fields, the references a path goes through, operators
 * fit for each field, and values (`value` is asked about each, to refuse sources where there are none). `fail` throws.
 */
export function parseWhere(config: Config, typeName: string, where: QueryWhere, options: { fail: (message: string) => never; value?: (value: unknown) => void; depth?: number }): Cond {
  const { fail } = options;
  if (!config.types.has(typeName)) return fail(`reads unknown type "${typeName}"`);
  const items: Cond[] = [];
  for (const [name, given] of Object.entries(where)) {
    if (given === undefined) continue;
    if (name === "$or" || name === "$and") {
      if (!Array.isArray(given) || given.length === 0) fail(`has an ${name} that isn't a list of conditions`);
      const parts = (given as QueryWhere[]).map((each) => parseWhere(config, typeName, each, options));
      items.push({ kind: name === "$or" ? "any" : "all", items: parts });
      continue;
    }
    if (name === "$references") {
      const references = given as QueryReferences;
      for (const component of references.components ?? []) if (!config.components.has(component)) fail(`counts references from "${component}", which is not a component`);
      if ((options.depth ?? 0) >= 2) fail("nests conditions more than two references deep");
      items.push({ kind: "references", type: references.type, components: references.components ?? [], where: parseWhere(config, references.type, references.where ?? {}, { ...options, depth: (options.depth ?? 0) + 1 }) });
      continue;
    }
    if (name.startsWith("$")) fail(`uses "${name}", which isn't part of the query language: ${[...LOGIC].join(", ")} are`);
    items.push(...parseTests(config, typeName, name, given as QueryCondition, options));
  }
  return items.length === 1 ? items[0]! : { kind: "all", items };
}

function parseTests(config: Config, typeName: string, name: string, condition: QueryCondition, options: Parameters<typeof parseWhere>[3]): Cond[] {
  const { fail } = options;
  const path: Step[] = [];
  let type = typeName;
  const segments = name.split(".");
  for (const step of segments.slice(0, -1)) {
    const field = config.types.get(type)?.fields[step];
    if (!field) return fail(`filters on "${name}", which "${type}" doesn't have`);
    if (!isRef(field) || field.targets.length !== 1) return fail(`filters through "${step}", which is not a reference to one type`);
    path.push({ from: type, field: step, via: field.kind === "ref" ? "ref" : "refs", to: field.targets[0]! });
    type = field.targets[0]!;
    if (path.length + (options.depth ?? 0) > 2) fail("nests conditions more than two references deep");
  }
  const last = segments.at(-1)!;
  const field = last === "id" ? undefined : config.types.get(type)?.fields[last];
  if (last !== "id" && !field) fail(`filters on "${name}", which "${type}" doesn't have`);
  if (isOperators(condition)) for (const key of Object.keys(condition)) if (!(VALUE_OPERATORS as readonly string[]).includes(key) && !(LIST_OPERATORS as readonly string[]).includes(key)) fail(`uses unknown operator "${key}" on "${name}" (a reference is filtered through with a dotted name: "${name}.${key}")`);
  const tests: Cond[] = [];
  for (const [operator, value] of comparisons(condition)) {
    const op = operator as Operator;
    options.value?.(value);
    const listOp = (LIST_OPERATORS as readonly string[]).includes(op);
    if (listOp && !(Array.isArray(value) || isSource(value))) fail(`gives "${op}" on "${name}" something that isn't a list, a list prop, a list field of the page or a parameter of the address`);
    const isRefs = field !== undefined && isRef(field) && field.kind !== "ref";
    const isArray = field !== undefined && (field.kind === "array" || field.kind === "multiSelect");
    if (isRefs && !["has", "hasAny", "hasAll"].includes(op)) fail(`filters the list "${name}": use { has: … }, { hasAny: … } or { hasAll: … }`);
    if (isArray && op !== "hasAny" && op !== "hasAll") fail(`filters the list "${name}": use { hasAny: … } or { hasAll: … }`);
    if (!isRefs && !isArray && (op === "has" || op === "hasAny" || op === "hasAll")) fail(`can't filter on "${name}" with "${op}"`);
    if (field && !isRefs && !isArray && !isRef(field) && columnType(field) === "jsonb") fail(`can't filter on "${name}", which is stored as JSON`);
    tests.push({ kind: "test", path, field: last, on: field, op, value });
  }
  return tests;
}

/** A where's conditions on fields that must all hold (its own, `$and`'s, or through a reference with a dotted name). */
export const fieldConditions = (where: QueryWhere): [string, QueryCondition][] =>
  Object.entries(where).flatMap(([name, condition]): [string, QueryCondition][] =>
    name === "$and" ? (condition as QueryWhere[]).flatMap(fieldConditions) : name === "$or" || name === "$references" || condition === undefined ? [] : [[name, condition as QueryCondition]],
  );
