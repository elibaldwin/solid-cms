import { stripNulls, unwrapRich } from "../content/resolve";
import type { Db } from "../db/types";
import { expandProjection, type CmsConfig } from "../schema/config";
import { isRef, type FieldMap, type LooseSelect, type Projected, type RefTarget, type Select } from "../schema/fields";
import { REFS, columnType, literal, quote, columnName, tableName, type Stage } from "../storage/names";
import { nextAlias, projectionObject, resetAliases } from "./plan";
import { searchDocument, searchQuery } from "./search";

type Scalar = string | number | boolean | null;

/** A comparison on one field. A bare value means equality. */
export type Condition =
  | Scalar
  | { eq?: Scalar; ne?: Scalar; gt?: Scalar; gte?: Scalar; lt?: Scalar; lte?: Scalar; in?: readonly Scalar[]; contains?: string };

/** Filters by field. A reference field takes a nested filter on the entry it points at. `id` filters on the entry's id. */
export interface LooseWhere {
  [field: string]: Condition | LooseWhere | readonly LooseWhere[] | undefined;
  and?: readonly LooseWhere[];
  or?: readonly LooseWhere[];
}

export type Where<Fields extends FieldMap> = {
  [K in keyof Fields]?: Fields[K] extends { readonly _target?: infer Target } ? (Target extends RefTarget ? Where<Target["fields"]> : LooseWhere) : Condition;
} & { id?: Condition; and?: readonly Where<Fields>[]; or?: readonly Where<Fields>[] };

export type Direction = "asc" | "desc";
export type OrderBy<Fields extends FieldMap> = { [K in keyof Fields]?: Direction } & { id?: Direction };

export interface FindOptions<Fields extends FieldMap, S> {
  where?: Where<Fields>;
  /** Fields to sort by, in order of precedence. */
  orderBy?: OrderBy<Fields>;
  limit?: number;
  offset?: number;
  /** What to read from each entry. Defaults to every field that isn't a reference. */
  select?: S & Select<Fields>;
  /** "published" (the default) or "draft", which reads each entry's draft if it has one. */
  stage?: Stage;
  /**
   * Words to look for in the entries' text and rich text, with Postgres full-text search: stemmed, so "sailing"
   * finds "sails", with "quoted phrases" and -excluded words. Without an `orderBy`, the best matches come first.
   */
  search?: string;
}

/** The same options for a type given by name, where nothing about its fields is known statically. */
export interface LooseFindOptions {
  where?: LooseWhere;
  orderBy?: Record<string, Direction>;
  limit?: number;
  offset?: number;
  select?: LooseSelect;
  stage?: Stage;
  search?: string;
}

type Config = Pick<CmsConfig, "types" | "maxDepth"> & Partial<Pick<CmsConfig, "components" | "pages">>;

const operators: Record<string, string> = { eq: "=", ne: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=" };

/** Picks, per entry, the row a stage reads: the published row, or for drafts the draft row if there is one. */
function stageCondition(typeName: string, alias: string, stage: Stage): string {
  if (stage === "published") return `${alias}.stage = 'published'`;
  const other = nextAlias();
  return `(${alias}.stage = 'draft' or not exists (select 1 from ${quote(tableName(typeName))} ${other} where ${other}.entry_id = ${alias}.entry_id and ${other}.stage = 'draft'))`;
}

function compileWhere(config: Config, typeName: string, alias: string, where: LooseWhere, stage: Stage, params: unknown[]): string {
  const def = config.types.get(typeName);
  if (!def) throw new Error(`Unknown type "${typeName}".`);
  const param = (value: unknown, cast = "") => {
    params.push(value);
    return `$${params.length}${cast}`;
  };
  const parts: string[] = [];
  for (const [name, condition] of Object.entries(where)) {
    if (condition === undefined) continue;
    if (name === "and" || name === "or") {
      const group = (condition as readonly LooseWhere[]).map((item) => compileWhere(config, typeName, alias, item, stage, params));
      if (group.length > 0) parts.push(`(${group.join(` ${name} `)})`);
      continue;
    }
    const field = def.fields[name];
    if (name !== "id" && !field) throw new Error(`"${typeName}" has no field "${name}" to filter on.`);

    if (field && isRef(field)) {
      if (field.targets.length > 1) throw new Error(`"${typeName}.${name}" can point at several types and can't be filtered through.`);
      const target = nextAlias();
      const inner = compileWhere(config, field.target, target, condition as LooseWhere, stage, params);
      const targetRow = `${quote(tableName(field.target))} ${target}`;
      if (field.kind === "ref") {
        parts.push(`exists (select 1 from ${targetRow} where ${target}.entry_id = ${alias}.${quote(columnName(name))} and ${stageCondition(field.target, target, stage)} and ${inner})`);
      } else {
        const link = nextAlias();
        parts.push(
          `exists (select 1 from ${REFS} ${link} join ${targetRow} on ${target}.entry_id = ${link}.target_id where ${link}.source_id = ${alias}.entry_id and ${link}.stage = ${alias}.stage and ${link}.path = ${literal(name)} and ${stageCondition(field.target, target, stage)} and ${inner})`,
        );
      }
      continue;
    }

    const type = field ? columnType(field) : "text";
    if (type === "jsonb") throw new Error(`"${typeName}.${name}" is stored as JSON and can't be filtered on.`);
    const cast = type === "date" ? "::date" : type === "timestamptz" ? "::timestamptz" : "";
    const column = name === "id" ? `${alias}.entry_id` : `${alias}.${quote(columnName(name))}`;
    const tests = typeof condition === "object" && condition !== null ? (condition as Record<string, unknown>) : { eq: condition };
    for (const [operator, value] of Object.entries(tests)) {
      if (value === undefined) continue;
      if (operator === "in") parts.push(`${column} = any(${param(value, type === "float8" ? "::float8[]" : type === "boolean" ? "::boolean[]" : "::text[]")})`);
      else if (operator === "contains") parts.push(`${column} ilike '%' || ${param(value)} || '%'`);
      else if (value === null) parts.push(`${column} is ${operator === "ne" ? "not " : ""}null`);
      else if (operators[operator]) parts.push(`${column} ${operators[operator]} ${param(value, cast)}`);
      else throw new Error(`Unknown filter operator "${operator}".`);
    }
  }
  return parts.length > 0 ? parts.join(" and ") : "true";
}

function defaultSelect(fields: FieldMap): LooseSelect {
  return Object.fromEntries(Object.entries(fields).filter(([, field]) => !isRef(field)).map(([name]) => [name, true as const]));
}

/** Compiles a query to one statement. Each result row is the projected JSON object for one entry. */
export function planFind(
  config: Config,
  typeName: string,
  options: LooseFindOptions & { count?: boolean } = {},
): { sql: string; params: unknown[] } {
  const def = config.types.get(typeName);
  if (!def) throw new Error(`Unknown type "${typeName}".`);
  resetAliases();
  const stage = options.stage ?? "published";
  const params: unknown[] = [];
  const conditions = [stageCondition(typeName, "t", stage), compileWhere(config, typeName, "t", options.where ?? {}, stage, params)];
  const words = options.search?.trim();
  const document = words ? searchDocument(def.fields, "t") : null;
  if (words && !document) throw new Error(`"${typeName}" has no text to search.`);
  let rank: string | undefined;
  if (words && document) {
    params.push(words);
    const query = searchQuery(`$${params.length}`);
    conditions.push(`${document} @@ ${query}`);
    rank = `ts_rank(${document}, ${query}) desc`;
  }
  const from = `from ${quote(tableName(typeName))} t where ${conditions.join(" and ")}`;
  if (options.count) return { sql: `select count(*)::int as count ${from}`, params };

  const projection = expandProjection(config, typeName, options.select ?? defaultSelect(def.fields), `find("${typeName}")`);
  const order = Object.entries(options.orderBy ?? {}).map(([name, direction]) => {
    if (name !== "id" && !def.fields[name]) throw new Error(`"${typeName}" has no field "${name}" to sort by.`);
    return `${name === "id" ? "t.entry_id" : `t.${quote(columnName(name))}`} ${direction === "desc" ? "desc" : "asc"} nulls last`;
  });
  if (rank && order.length === 0) order.push(rank);
  // The id breaks ties, so paging through equal sort values is stable.
  order.push("t.entry_id asc");
  const page = [
    options.limit !== undefined ? `limit ${Math.max(0, Math.floor(options.limit))}` : "",
    options.offset ? `offset ${Math.max(0, Math.floor(options.offset))}` : "",
  ];
  return { sql: `select ${projectionObject(projection, "t", stage)} as row ${from} order by ${order.join(", ")} ${page.join(" ")}`.trim(), params };
}

export interface Finder {
  /** Entries of a type, filtered, sorted and paged, in one SQL statement. Pass the type itself for an inferred result. */
  find<Target extends RefTarget, const S = { [K in keyof Target["fields"]]?: true }>(
    type: Target,
    options?: FindOptions<Target["fields"], S>,
  ): Promise<Projected<Target, S>[]>;
  find(type: string, options?: LooseFindOptions): Promise<({ id: string; type: string } & Record<string, unknown>)[]>;
  count<Target extends RefTarget>(type: Target, options?: Pick<FindOptions<Target["fields"], unknown>, "where" | "stage" | "search">): Promise<number>;
  count(type: string, options?: Pick<LooseFindOptions, "where" | "stage" | "search">): Promise<number>;
}

export function createFinder(config: Config, db: Db): Finder {
  const nameOf = (type: RefTarget | string) => (typeof type === "string" ? type : type.name);
  return {
    async find(type: RefTarget | string, options: LooseFindOptions = {}) {
      const { sql, params } = planFind(config, nameOf(type), options);
      const { rows } = await db.query<{ row: never }>(sql, params);
      const resolving = { types: config.types, components: config.components ?? new Map() };
      return rows.map((entry) => unwrapRich(resolving, stripNulls(entry.row)));
    },
    async count(type: RefTarget | string, options: Pick<LooseFindOptions, "where" | "stage" | "search"> = {}) {
      const { sql, params } = planFind(config, nameOf(type), { ...options, count: true });
      const { rows } = await db.query<{ count: number }>(sql, params);
      return rows[0]?.count ?? 0;
    },
  };
}
