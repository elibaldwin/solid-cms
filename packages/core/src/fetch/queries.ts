import type { Block } from "../content/blocks";
import { walkBlocks } from "../content/blocks";
import { stripNulls } from "../content/resolve";
import { ConfigError, expandProjection, type CmsConfig } from "../schema/config";
import { fieldsOf, isQuery, isRef, itemOf, type AnyField, type QueryCondition, type QueryList, type QueryShape, type QuerySource, type QueryValue } from "../schema/fields";
import { REFS, columnType, literal, quote, snake, tableName, type Stage } from "../storage/names";
import { nextAlias, projectionObject } from "./plan";
import { searchDocument, searchQuery } from "./search";

type Config = Pick<CmsConfig, "types" | "components" | "maxDepth">;

/** A component prop that is a query. */
export interface QuerySite {
  component: string;
  prop: string;
  query: QueryShape;
}

export function querySites(config: Pick<CmsConfig, "components">): QuerySite[] {
  const sites: QuerySite[] = [];
  for (const def of config.components.values()) {
    for (const [prop, field] of Object.entries(def.props)) if (isQuery(field)) sites.push({ component: def.name, prop, query: field.query });
  }
  return sites;
}

const isSource = (value: QueryValue): value is QuerySource => typeof value === "object" && value !== null;
const conditionsOf = (condition: QueryCondition): [operator: string, value: QueryValue][] =>
  typeof condition === "object" && condition !== null && !("prop" in condition) && !("url" in condition) && !("page" in condition)
    ? (Object.entries(condition).filter(([, value]) => value !== undefined) as [string, QueryValue][])
    : [["eq", condition as QueryValue]];

const holdsQuery = (field: AnyField): boolean => {
  if (isQuery(field)) return true;
  const item = itemOf(field);
  return item ? holdsQuery(item) : Object.values(fieldsOf(field) ?? {}).some(holdsQuery);
};

/** Checks every query against the schema, when the config loads: a mistake here would otherwise be a SQL error on every page. */
export function checkQueries(config: Config): void {
  for (const def of config.types.values()) {
    for (const [name, field] of Object.entries(def.fields)) if (holdsQuery(field)) throw new ConfigError(`"${def.name}.${name}" is a query. Queries are for component props.`);
  }
  for (const def of config.components.values()) {
    for (const [name, field] of Object.entries(def.props)) {
      if (!isQuery(field) && holdsQuery(field)) throw new ConfigError(`Query "${def.name}.${name}" is nested in a list or an object. A query is a prop of its own.`);
    }
  }
  for (const { component, prop, query } of querySites(config)) {
    const where = `Query "${component}.${prop}"`;
    const target = config.types.get(query.target);
    if (!target) throw new ConfigError(`${where} reads unknown type "${query.target}".`);
    expandProjection(config, query.target, query.select, where);
    const props = config.components.get(component)!.props;
    const checkValue = (value: QueryValue) => {
      if (isSource(value) && "prop" in value && !(value.prop in props)) throw new ConfigError(`${where} filters by prop "${value.prop}", which the component doesn't have.`);
    };
    for (const [name, condition] of Object.entries(query.where)) {
      const field = name === "id" ? undefined : target.fields[name];
      if (name !== "id" && !field) throw new ConfigError(`${where} filters on "${name}", which "${query.target}" doesn't have.`);
      for (const [operator, value] of conditionsOf(condition)) {
        checkValue(value);
        if (!["eq", "ne", "gt", "gte", "lt", "lte", "contains", "has"].includes(operator)) throw new ConfigError(`${where} uses unknown operator "${operator}".`);
        if (field?.kind === "refs" && operator !== "has") throw new ConfigError(`${where} filters the list "${name}": use { has: … }.`);
        if (field && field.kind !== "refs" && (operator === "has" || columnType(field) === "jsonb")) throw new ConfigError(`${where} can't filter on "${name}" with "${operator}".`);
      }
    }
    const sortable = (name: string) => {
      const field = name === "id" ? undefined : target.fields[name];
      if (name !== "id" && (!field || columnType(field) === "jsonb")) throw new ConfigError(`${where} can't sort by "${name}".`);
    };
    for (const name of Object.keys(query.orderBy)) sortable(name);
    if (query.sort) {
      if (!(query.sort.default in query.sort.options)) throw new ConfigError(`${where} sorts by "${query.sort.default}" by default, which is not one of its orders.`);
      for (const order of Object.values(query.sort.options)) for (const name of Object.keys(order)) sortable(name);
    }
    if (typeof query.limit === "object" && props[query.limit.prop]?.kind !== "number") throw new ConfigError(`${where} takes its limit from "${query.limit.prop}", which is not a number prop.`);
    if (query.search) {
      checkValue(query.search);
      if (!searchDocument(target.fields, "t")) throw new ConfigError(`${where} searches "${query.target}", which has no text to search.`);
    }
  }
}

/** Where the statement finds what a query depends on. Each is a SQL expression. */
export interface QueryInputs {
  /** A FROM item named `b` whose `value` column holds each block of one component, as jsonb with its id and props. */
  rows: (component: string) => string;
  /** The URL's parameters, as a jsonb object of strings. */
  url: string;
  /** A field of the page ("id" for its id), as text. */
  page: (name: string) => string;
}

const operators: Record<string, string> = { eq: "=", ne: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=" };

/** A value as SQL text or null: a literal, or wherever the query says it comes from. */
function valueSql(value: QueryValue, props: Record<string, AnyField>, inputs: QueryInputs): { sql: string; fixed: boolean } {
  if (!isSource(value)) return { sql: literal(String(value)), fixed: true };
  if ("url" in value) return { sql: `nullif(${inputs.url}->>${literal(value.url)}, '')`, fixed: false };
  if ("page" in value) return { sql: `nullif(${inputs.page(value.page)}, '')`, fixed: false };
  // An unset prop falls back to its declared default, as it does everywhere else.
  const fallback = props[value.prop]?.options.default;
  const stored = `nullif(b.value->'props'->>${literal(value.prop)}, '')`;
  return { sql: fallback === undefined || typeof fallback === "object" ? stored : `coalesce(${stored}, ${literal(String(fallback))})`, fixed: false };
}

/** Casts a text value to a column's type, yielding null instead of an error for text that isn't one (a mangled URL). */
function typed(sql: string, type: string): string {
  if (type === "float8") return `(case when ${sql} ~ '^-?[0-9]+(\\.[0-9]+)?$' then ${sql}::float8 end)`;
  if (type === "boolean") return `(case when ${sql} in ('true', 'false') then ${sql}::boolean end)`;
  if (type === "date") return `(case when ${sql} ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then ${sql}::date end)`;
  if (type === "timestamptz") return `(case when ${sql} ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}' then ${sql}::timestamptz end)`;
  return sql;
}

function whereSql(config: Config, site: QuerySite, alias: string, stage: Stage, inputs: QueryInputs): string {
  const target = config.types.get(site.query.target)!;
  const props = config.components.get(site.component)!.props;
  const parts: string[] = [];
  if (stage === "published") parts.push(`${alias}.stage = 'published'`);
  else {
    const other = nextAlias();
    parts.push(`(${alias}.stage = 'draft' or not exists (select 1 from ${quote(tableName(target.name))} ${other} where ${other}.entry_id = ${alias}.entry_id and ${other}.stage = 'draft'))`);
  }
  for (const [name, condition] of Object.entries(site.query.where)) {
    const field = name === "id" ? undefined : target.fields[name];
    const type = field && !isRef(field) ? columnType(field) : "text";
    const column = name === "id" ? `${alias}.entry_id` : `${alias}.${quote(snake(name))}`;
    for (const [operator, value] of conditionsOf(condition)) {
      const { sql, fixed } = valueSql(value, props, inputs);
      const given = typed(sql, type);
      let test: string;
      if (operator === "has") {
        const link = nextAlias();
        test = `exists (select 1 from ${REFS} ${link} where ${link}.source_id = ${alias}.entry_id and ${link}.stage = ${alias}.stage and ${link}.path = ${literal(name)} and ${link}.target_id = ${sql})`;
      } else if (operator === "contains") test = `${column} ilike '%' || ${sql} || '%'`;
      else test = `${column} ${operators[operator]} ${given}`;
      // A filter whose value isn't given (an unset prop, a URL without the parameter) doesn't filter.
      parts.push(fixed ? test : `(${given} is null or ${test})`);
    }
  }
  if (site.query.search) {
    // The words a reader typed: empty or missing means no word filter, as for any other filter from the URL.
    const { sql } = valueSql(site.query.search, props, inputs);
    const document = searchDocument(target.fields, alias)!;
    parts.push(`(coalesce(${sql}, '') = '' or ${document} @@ ${searchQuery(sql)})`);
  }
  return parts.join(" and ");
}

function orderSql(site: QuerySite, alias: string, inputs: QueryInputs): string {
  const column = (name: string) => (name === "id" ? `${alias}.entry_id` : `${alias}.${quote(snake(name))}`);
  const order = Object.entries(site.query.orderBy).map(([name, direction]) => `${column(name)} ${direction === "desc" ? "desc" : "asc"} nulls last`);
  // An order the reader chose: each of its fields sorts only when that order is the one asked for.
  const sort = site.query.sort;
  const chosen = sort
    ? (() => {
        const names = Object.keys(sort.options).map(literal).join(", ");
        const asked = `(${inputs.url}->>${literal(sort.param)})`;
        const key = `(case when ${asked} in (${names}) then ${asked} else ${literal(sort.default)} end)`;
        return Object.entries(sort.options).flatMap(([name, fields]) =>
          Object.entries(fields).map(([field, direction]) => `(case when ${key} = ${literal(name)} then ${column(field)} end) ${direction === "desc" ? "desc" : "asc"} nulls last`),
        );
      })()
    : [];
  // The id breaks ties, so paging through equal sort values is stable.
  return [...chosen, ...order, `${alias}.entry_id asc`].join(", ");
}

/**
 * The jsonb array of query results for every query prop of every block in a tree: one element per block and prop,
 * holding the block's id, the prop, the page of items and the total. One expression, so it rides in the page's statement.
 */
export function queriesSql(config: Config, stage: Stage, inputs: QueryInputs): string {
  const sites = querySites(config);
  if (sites.length === 0) return "'[]'::jsonb";
  const selects = sites.map((site) => {
    const { query } = site;
    const table = quote(tableName(query.target));
    const props = config.components.get(site.component)!.props;
    const limit =
      typeof query.limit === "number"
        ? String(Math.max(0, Math.floor(query.limit)))
        : `least(greatest(coalesce(floor(${typed(valueSql({ prop: query.limit.prop }, props, inputs).sql, "float8")})::int, ${Math.floor(query.limit.default)}), 0), ${Math.floor(query.limit.max)})`;
    const pageText = query.pageParam ? `(${inputs.url}->>${literal(query.pageParam)})` : undefined;
    const page = pageText ? `(case when ${pageText} ~ '^[0-9]{1,6}$' then greatest(${pageText}::int, 1) else 1 end)` : "1";
    const counted = nextAlias();
    const listed = nextAlias();
    const projection = expandProjection(config, query.target, query.select, `Query "${site.component}.${site.prop}"`);
    const items = `(select coalesce(jsonb_agg(x.data order by x.rn), '[]'::jsonb) from (select ${projectionObject(projection, listed, stage)} as data, row_number() over (order by ${orderSql(site, listed, inputs)}) as rn from ${table} ${listed} where ${whereSql(config, site, listed, stage, inputs)} order by ${orderSql(site, listed, inputs)} limit lim.n offset (pg.n - 1) * lim.n) x)`;
    const total = `(select count(*)::int from ${table} ${counted} where ${whereSql(config, site, counted, stage, inputs)})`;
    const blocks = inputs.rows(site.component);
    return `select jsonb_build_object('block', b.value->>'id', 'prop', ${literal(site.prop)}, 'limit', lim.n, 'page', pg.n, 'total', ${total}, 'items', ${items}) as result from ${blocks} cross join lateral (select ${limit} as n) lim cross join lateral (select ${page} as n) pg`;
  });
  return `(select coalesce(jsonb_agg(q.result), '[]'::jsonb) from (${selects.join(" union all ")}) q)`;
}

export interface QueryRow {
  block: string;
  prop: string;
  limit: number;
  page: number;
  total: number;
  items: unknown[];
}

export const emptyQueryResult = (): QueryList<never> => ({ items: [], total: 0, page: 1, pages: 0, pageSize: 0, params: {} });

export const toQueryResult = (row: QueryRow, params: Record<string, string> = {}): QueryList<unknown> => ({
  items: stripNulls(row.items),
  total: row.total,
  page: row.page,
  pageSize: row.limit,
  pages: row.limit > 0 ? Math.ceil(row.total / row.limit) : 0,
  params,
});

/** The URL parameters one query reads: its page parameter and those its conditions take values from. */
function urlParamsOf(query: QueryShape): string[] {
  const names = new Set<string>([...(query.pageParam ? [query.pageParam] : []), ...(query.sort ? [query.sort.param] : []), ...(query.search && "url" in query.search ? [query.search.url] : [])]);
  for (const condition of Object.values(query.where)) for (const [, value] of conditionsOf(condition)) if (isSource(value) && "url" in value) names.add(value.url);
  return [...names];
}

/** Puts each query's result where its component reads it: the block's prop of that name. */
export function applyQueryRows(config: Pick<CmsConfig, "components">, blocks: Block[], rows: readonly QueryRow[], url: Readonly<Record<string, string>> = {}): void {
  const byBlock = new Map(rows.map((row) => [`${row.block}/${row.prop}`, row]));
  for (const block of walkBlocks(blocks)) {
    for (const [prop, field] of Object.entries(config.components.get(block.type)?.props ?? {})) {
      if (!isQuery(field)) continue;
      const row = byBlock.get(`${block.id}/${prop}`);
      const params = Object.fromEntries(urlParamsOf(field.query).flatMap((name) => (url[name] ? [[name, url[name]]] : [])));
      block.props[prop] = row ? toQueryResult(row, params) : emptyQueryResult();
    }
  }
}

const TYPE_TAG = "type:";

/**
 * The cache tag a query's result depends on. A query that filters on one entry of a reference field depends only on
 * entries with that reference ("type:article:section=news"); any other query depends on every entry of the type.
 */
function tagOf(site: QuerySite, target: Record<string, AnyField>, read: (source: QuerySource) => unknown): string {
  for (const [name, condition] of Object.entries(site.query.where)) {
    const field = target[name];
    if (!field || !isRef(field)) continue;
    for (const [operator, value] of conditionsOf(condition)) {
      if (operator !== "eq" && operator !== "has") continue;
      const stored = isSource(value) ? read(value) : value;
      // A prop that has been resolved already holds the entry, not its id.
      const given = typeof stored === "object" && stored !== null ? (stored as { id?: unknown }).id : stored;
      if (typeof given === "string" && given !== "") return `${TYPE_TAG}${site.query.target}:${name}=${given}`;
    }
  }
  return `${TYPE_TAG}${site.query.target}`;
}

/** The tags of every query on a page. They join the page's dependency set, so a new matching entry invalidates it (CACHE-1). */
export function queryTags(config: Pick<CmsConfig, "types" | "components">, blocks: readonly Block[], context: { url: Readonly<Record<string, string>>; page: Readonly<Record<string, unknown>> }): string[] {
  const tags = new Set<string>();
  for (const block of walkBlocks(blocks)) {
    const def = config.components.get(block.type);
    for (const [prop, field] of Object.entries(def?.props ?? {})) {
      if (!isQuery(field)) continue;
      const target = config.types.get(field.query.target)?.fields ?? {};
      tags.add(
        tagOf({ component: block.type, prop, query: field.query }, target, (source) =>
          "prop" in source ? (block.props[source.prop] ?? def?.props[source.prop]?.options.default) : "url" in source ? context.url[source.url] : context.page[source.page],
        ),
      );
    }
  }
  return [...tags];
}

/** The tags an entry answers to, if any component queries its type: the type, and the type with each entry it references. */
export function entryTags(config: Pick<CmsConfig, "types" | "components">, type: string, data: Record<string, unknown> | undefined): string[] {
  if (!querySites(config).some((site) => site.query.target === type)) return [];
  const tags = [`${TYPE_TAG}${type}`];
  for (const [name, field] of Object.entries(config.types.get(type)?.fields ?? {})) {
    if (!isRef(field)) continue;
    const value = data?.[name];
    for (const target of Array.isArray(value) ? value : [value]) if (typeof target === "string" && target !== "") tags.push(`${TYPE_TAG}${type}:${name}=${target}`);
  }
  return tags;
}

/** The URL parameters any query reads. A page cache varies on these and on nothing else in the query string. */
export function queryUrlParams(config: Pick<CmsConfig, "components">): string[] {
  const names = new Set<string>();
  for (const { query } of querySites(config)) {
    if (query.pageParam) names.add(query.pageParam);
    if (query.sort) names.add(query.sort.param);
    if (query.search && "url" in query.search) names.add(query.search.url);
    for (const condition of Object.values(query.where)) for (const [, value] of conditionsOf(condition)) if (isSource(value) && "url" in value) names.add(value.url);
  }
  return [...names].sort();
}

/** What the queries of a block tree depend on besides the database: the props they read. The editor re-runs them when this changes. */
export function queryInputsOf(config: Pick<CmsConfig, "components">, blocks: readonly Block[]): unknown[] {
  const inputs: unknown[] = [];
  for (const block of walkBlocks(blocks)) {
    for (const [prop, field] of Object.entries(config.components.get(block.type)?.props ?? {})) {
      if (!isQuery(field)) continue;
      const read = new Set<string>();
      for (const condition of Object.values(field.query.where)) for (const [, value] of conditionsOf(condition)) if (isSource(value) && "prop" in value) read.add(value.prop);
      if (typeof field.query.limit === "object") read.add(field.query.limit.prop);
      inputs.push([block.id, prop, [...read].sort().map((name) => block.props[name] ?? null)]);
    }
  }
  return inputs;
}
