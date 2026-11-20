import { stripNulls, unwrapRich } from "../content/resolve";
import type { Db } from "../db/types";
import { expandProjection, type CmsConfig } from "../schema/config";
import { isRef, type FieldMap, type LooseSelect, type Projected, type QueryCondition, type QueryReferences, type QueryWhere, type RefTarget, type Select } from "../schema/fields";
import { parseWhere } from "../schema/where";
import { quote, columnName, tableName, type Stage } from "../schema/names";
import { projectionObject } from "./plan";
import { searchDocument, searchQuery } from "./search";
import { compileCond, parameterValues, stageSql, compileContext } from "./where";

/** A comparison on one field: a bare value means equality. The query language's (ONE-1). */
export type Condition = QueryCondition;

/**
 * Filters, in the query language (ONE-1): fields by name, a referenced entry's fields by a dotted name
 * ("category.slug"), `$and`, `$or` and `$references`. `id` filters on the entry's id.
 */
export type LooseWhere = QueryWhere;
export type Where<Fields extends FieldMap> = { [K in keyof Fields & string]?: QueryCondition } & { [path: `${string}.${string}`]: QueryCondition | undefined } & {
  id?: QueryCondition;
  $and?: readonly Where<Fields>[];
  $or?: readonly Where<Fields>[];
  $references?: QueryReferences;
};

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
  const cx = compileContext();
  const stage = options.stage ?? "published";
  const params: unknown[] = [];
  const where = parseWhere({ types: config.types, components: config.components ?? new Map() }, typeName, options.where ?? {}, {
    fail: (message) => {
      throw new Error(`find("${typeName}") ${message}.`);
    },
  });
  const conditions = [stageSql(cx, typeName, "t", stage), compileCond(cx, where, "t", stage, parameterValues(params))];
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
  return { sql: `select ${projectionObject(cx, projection, "t", stage)} as row ${from} order by ${order.join(", ")} ${page.join(" ")}`.trim(), params };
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
