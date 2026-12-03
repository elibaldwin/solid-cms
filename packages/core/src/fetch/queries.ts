import type { Block } from "../schema/blocks";
import { walkBlocks } from "../schema/blocks";
import { stripNulls, unwrapRich } from "../content/resolve";
import { expandProjection, type CmsConfig } from "../schema/config";
import { isPageQuery, isQuery, type AnyField, type QueryList, type QueryList_, type QueryShape, type QueryValue } from "../schema/fields";
import { comparisons, isSource } from "../schema/where";
import { ENTRIES, literal, quote, columnName, tableName, type Stage } from "../schema/names";
import { projectionObject } from "./plan";
import { searchDocument, searchQuery } from "./search";
import { compileCond, stageSql, type Compile, type ValueSql } from "./where";
import { type QuerySite, querySites, whereOf, tiersOf, propsOf, emptyQueryResult, queryConditions, selectOf, PUBLISHED_AT } from "../schema/queries";

type Config = Pick<CmsConfig, "types" | "components" | "maxDepth"> & Partial<Pick<CmsConfig, "pages">>;

/** Where the statement finds what a query depends on. Each is a SQL expression. */
export interface QueryInputs {
  /** A FROM item named `b` whose `value` column holds each block of one component, as jsonb with its id and props. */
  rows: (component: string) => string;
  /** The URL's parameters, as a jsonb object of strings. */
  url: string;
  /** A field of the page ("id" for its id), as text. */
  page: (name: string) => string;
  /** A field of the page as it is stored, as jsonb: what a list from the page is read from. */
  pageJson: (name: string) => string;
  /** Which components' queries to write: by default all, or only those a page holds (READ-1). */
  keep?: (component: string) => boolean;
}

/** A value as SQL text or null: a literal, or wherever the query says it comes from. */
function valueSql(value: QueryValue, props: Record<string, AnyField>, inputs: QueryInputs): { sql: string; fixed: boolean } {
  if (!isSource(value)) return { sql: literal(String(value)), fixed: true };
  if ("url" in value) return { sql: `nullif(${inputs.url}->>${literal(value.url)}, '')`, fixed: false };
  // A value from the page filters by it, and a page without the value lists nothing, so an index on the column serves
  // the filter: an optional "value is null or …" can't use one (FINDINGS, DOCS-5).
  if ("page" in value) return { sql: `nullif(${inputs.page(value.page)}, '')`, fixed: true };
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

/**
 * A list's values as a SQL text array, or null when it is empty: for a list of references, their ids (resolved or not),
 * or one key of each item. A dotted key reads through lists inside the items: "cards.url" is the url of each card of
 * each item.
 */
const valuesOf = (json: string, key?: string) => {
  const list = `case jsonb_typeof(${json}) when 'array' then ${json} when 'string' then jsonb_build_array(${json}) else '[]'::jsonb end`;
  if (key?.includes(".")) {
    const path = `lax $[*]${key
      .split(".")
      .map((part) => `.${JSON.stringify(part)}`)
      .join("[*]")}`;
    return `((select nullif(array_agg(v #>> '{}'), '{}') from jsonb_path_query(${list}, ${literal(path)}) v where jsonb_typeof(v) in ('string', 'number') and v #>> '{}' <> '')::text[])`;
  }
  return `((select nullif(array_agg(${key ? `v.value->>${literal(key)}` : "coalesce(v.value->>'id', v.value #>> '{}')"}), '{}') from jsonb_array_elements(${list}) v where v.value #>> '{}' <> '')::text[])`;
};

/**
 * A list as a SQL text array. One from a prop that isn't set doesn't filter; one from the page filters by it, and a
 * page without values in it lists nothing, as a value from the page does.
 */
function listSql(value: QueryList_, inputs: QueryInputs): { sql: string; fixed: boolean } {
  if (Array.isArray(value)) return { sql: `array[${value.map((each) => literal(String(each))).join(", ") || "null"}]::text[]`, fixed: true };
  if ("page" in value) return { sql: valuesOf(inputs.pageJson(value.page)), fixed: true };
  // A parameter of the address is a list of its one value; an address without it doesn't filter.
  if ("url" in value) return { sql: valuesOf(`(${inputs.url}->${literal(value.url)})`), fixed: false };
  // A list of objects gives one key of each: the addresses in a list of links.
  const prop = value as { prop: string; only?: readonly string[]; key?: string };
  const sql = valuesOf(`b.value->'props'->${literal(prop.prop)}`, prop.key);
  // Narrowed to the values that apply here: when none of the prop's do, it doesn't filter.
  if (!prop.only) return { sql, fixed: false };
  return { sql: `((select nullif(array_agg(o.v), '{}') from unnest(${sql}) as o(v) where o.v = any(array[${prop.only.map((each) => literal(each)).join(", ") || "null"}]::text[]))::text[])`, fixed: false };
}

/** Values as a query reads them: written out, or from the block's props, the URL and the page. */
function sourceValues(props: Record<string, AnyField>, inputs: QueryInputs, strict = false): ValueSql {
  return {
    strict,
    value(value, type) {
      const { sql, fixed } = valueSql(value, props, inputs);
      return { sql: typed(sql, type), text: sql, fixed };
    },
    list(value) {
      return { ...listSql(value, inputs), asText: true };
    },
  };
}

/** Which tier an entry is in, from 0, for a query with tiers: its conditions compiled, each a value that must be given. */
function tierSql(cx: Compile, config: Config, site: QuerySite, target: string, alias: string, stage: Stage, inputs: QueryInputs): string | undefined {
  const tiers = tiersOf(config, site, target);
  if (tiers.length === 0) return undefined;
  const values = sourceValues(propsOf(config, site.component), inputs, true);
  return `(case ${tiers.map((tier, index) => `when ${compileCond(cx, tier, alias, stage, values)} then ${index}`).join(" ")} end)`;
}

function whereSql(cx: Compile, config: Config, site: QuerySite, alias: string, stage: Stage, inputs: QueryInputs, target = site.query.target): string {
  const props = propsOf(config, site.component);
  const parts = [stageSql(cx, target, alias, stage), compileCond(cx, whereOf(config, site, target), alias, stage, sourceValues(props, inputs))];
  // In a tier, as an "or" of its conditions rather than its case expression, so the conditions' indexes serve.
  const tiers = tiersOf(config, site, target);
  if (tiers.length > 0) {
    const values = sourceValues(props, inputs, true);
    parts.push(`(${tiers.map((tier) => `(${compileCond(cx, tier, alias, stage, values)})`).join(" or ")})`);
  }
  if (site.query.types) {
    const list = listSql(site.query.types, inputs).sql;
    parts.push(`(${list} is null or ${literal(target)} = any(${list}))`);
  }
  if (site.query.search) {
    // The words a reader typed: empty or missing means no word filter, as for any other filter from the URL, unless
    // the words are needed, when it means nothing listed (a search page with no words lists nothing it would read).
    const { sql } = valueSql(site.query.search, props, inputs);
    const document = searchDocument(config.types.get(target)!.fields, alias)!;
    const needed = "url" in site.query.search && site.query.search.needed === true;
    parts.push(needed ? `(coalesce(${sql}, '') <> '' and ${document} @@ ${searchQuery(sql)})` : `(coalesce(${sql}, '') = '' or ${document} @@ ${searchQuery(sql)})`);
  }
  return parts.join(" and ");
}

/**
 * How well an entry matches the words a reader typed, for a search with no order of its own: what it is ranked by,
 * best first, as `cms.find` ranks. Undefined when the query has an order, or doesn't search.
 */
function rankSql(config: Config, site: QuerySite, alias: string, inputs: QueryInputs, target: string): string | undefined {
  const { query } = site;
  if (!query.search || Object.keys(query.orderBy).length > 0) return undefined;
  const { sql } = valueSql(query.search, propsOf(config, site.component), inputs);
  return `(case when coalesce(${sql}, '') = '' then 0 else ts_rank(${searchDocument(config.types.get(target)!.fields, alias)!}, ${searchQuery(sql)}) end)`;
}

/** A column to sort by, under `alias`: a field's, the id, or when the entry was last published. */
function sortColumn(cx: Compile, alias: string, name: string): string {
  if (name === "id") return `${alias}.entry_id`;
  if (name !== PUBLISHED_AT) return `${alias}.${quote(columnName(name))}`;
  const entry = cx.alias();
  return `(select ${entry}.published_at from ${ENTRIES} ${entry} where ${entry}.id = ${alias}.entry_id)`;
}

const direction = (value: string) => (value === "desc" ? "desc" : "asc");

function orderSql(cx: Compile, config: Config, site: QuerySite, alias: string, stage: Stage, inputs: QueryInputs): string {
  const column = (name: string) => sortColumn(cx, alias, name);
  const tier = tierSql(cx, config, site, site.query.target, alias, stage, inputs);
  const order = Object.entries(site.query.orderBy).map(([name, given]) => `${column(name)} ${direction(given)} nulls last`);
  // An order the reader chose: each of its fields sorts only when that order is the one asked for.
  const sort = site.query.sort;
  const chosen = sort
    ? (() => {
        const names = Object.keys(sort.options).map(literal).join(", ");
        const asked = `(${inputs.url}->>${literal(sort.param)})`;
        const key = `(case when ${asked} in (${names}) then ${asked} else ${literal(sort.default)} end)`;
        return Object.entries(sort.options).flatMap(([name, fields]) =>
          Object.entries(fields).map(([field, given]) => `(case when ${key} = ${literal(name)} then ${column(field)} end) ${direction(given)} nulls last`),
        );
      })()
    : [];
  const rank = rankSql(config, site, alias, inputs, site.query.target);
  // The id breaks ties, so paging through equal sort values is stable.
  return [...(tier ? [`${tier} asc`] : []), ...chosen, ...order, ...(rank ? [`${rank} desc`] : []), `${alias}.entry_id asc`].join(", ");
}

/**
 * A query's page of items and its total, as SQL expressions over `lim.n` and `pg.n`. A query over several types
 * finds and orders the entries of all of them first, then projects only the page it yields, each in its own type.
 */
function resultSql(cx: Compile, config: Config, site: QuerySite, stage: Stage, inputs: QueryInputs): { items: string; total: string; lateral?: string } {
  const { query } = site;
  const projectionOf = (target: string) => expandProjection(config, target, selectOf(query, target), `Query "${site.component}.${site.prop}"`);
  const count = (target: string) => {
    const counted = cx.alias();
    return `(select count(*)::int from ${quote(tableName(target))} ${counted} where ${whereSql(cx, config, site, counted, stage, inputs, target)})`;
  };
  if (query.targets.length <= 1) {
    const listed = cx.alias();
    const items = `(select coalesce(jsonb_agg(x.data order by x.rn), '[]'::jsonb) from (select ${projectionObject(cx, projectionOf(query.target), listed, stage)} as data, row_number() over (order by ${orderSql(cx, config, site, listed, stage, inputs)}) as rn from ${quote(tableName(query.target))} ${listed} where ${whereSql(cx, config, site, listed, stage, inputs)} order by ${orderSql(cx, config, site, listed, stage, inputs)} ${windowSql(query)}) x)`;
    return { items, total: count(query.target) };
  }
  const keys = Object.entries(query.orderBy);
  const tiered = query.tiers.length > 0;
  const branches = query.targets.map((target) => {
    const row = cx.alias();
    const columns = [`${literal(target)}::text as type`, `${row}.entry_id as id`, `${row}.stage as stage`];
    if (tiered) columns.push(`${tierSql(cx, config, site, target, row, stage, inputs)} as tier`);
    keys.forEach(([name], index) => columns.push(`${sortColumn(cx, row, name)} as k${index}`));
    const rank = rankSql(config, site, row, inputs, target);
    if (rank) columns.push(`${rank} as rk`);
    return `select ${columns.join(", ")} from ${quote(tableName(target))} ${row} where ${whereSql(cx, config, site, row, stage, inputs, target)}`;
  });
  const ranked = Boolean(query.search) && keys.length === 0;
  const order = [...(tiered ? ["u.tier asc"] : []), ...keys.map(([, given], index) => `u.k${index} ${direction(given)} nulls last`), ...(ranked ? ["u.rk desc"] : []), "u.id asc"].join(", ");
  const projected = query.targets.map((target) => {
    const row = cx.alias();
    return `when ${literal(target)} then (select ${projectionObject(cx, projectionOf(target), row, stage)} from ${quote(tableName(target))} ${row} where ${row}.entry_id = x.id and ${row}.stage = x.stage)`;
  });
  // The page of entries and how many there are in all, from one pass over them; past the last page, counted apart.
  const found = cx.alias();
  const lateral = `cross join lateral (select coalesce(jsonb_agg(case x.type ${projected.join(" ")} end order by x.rn), '[]'::jsonb) as items, max(x.total)::int as total from (select u.type, u.id, u.stage, row_number() over (order by ${order}) as rn, count(*) over () as total from (${branches.join(" union all ")}) u order by ${order} ${windowSql(query)}) x) ${found}`;
  return { items: `${found}.items`, total: `coalesce(${found}.total, ${query.targets.map(count).join(" + ")})`, lateral };}

/**
 * The jsonb array of query results for every query prop of every block in a tree: one element per block and prop,
 * holding the block's id, the prop, the page of items and the total. One expression, so it rides in the page's statement.
 */
export function queriesSql(cx: Compile, config: Config, stage: Stage, inputs: QueryInputs): string {
  const sites = querySites(config).filter((site) => inputs.keep?.(site.component) ?? true);
  if (sites.length === 0) return "'[]'::jsonb";
  const selects = sites.map((site) => {
    const { query } = site;
    const props = propsOf(config, site.component);
    const limit =
      typeof query.limit === "number"
        ? String(Math.max(0, Math.floor(query.limit)))
        : `least(greatest(coalesce(floor(${typed(valueSql({ prop: query.limit.prop }, props, inputs).sql, "float8")})::int, ${Math.floor(query.limit.default)}), 0), ${Math.floor(query.limit.max)})`;
    const pageText = query.pageParam ? `(${inputs.url}->>${literal(query.pageParam)})` : undefined;
    const page = pageText ? `(case when ${pageText} ~ '^[0-9]{1,6}$' then greatest(${pageText}::int, 1) else 1 end)` : "1";
    const { items, total, lateral } = resultSql(cx, config, site, stage, inputs);
    const blocks = inputs.rows(site.component);
    return `select jsonb_build_object('block', b.value->>'id', 'prop', ${literal(site.prop)}, 'limit', lim.n, 'page', pg.n, 'total', ${total}, 'items', ${items}) as result from ${blocks} cross join lateral (select ${limit} as n) lim cross join lateral (select ${page} as n) pg${lateral ? ` ${lateral}` : ""}`;
  });
  return `(select coalesce(jsonb_agg(q.result), '[]'::jsonb) from (${selects.join(" union all ")}) q)`;
}

/** The most pages a "load more" list adds up: its later pages are its last one. */
export const MORE_PAGES = 50;

/** The rows of a query's page: one page of them, or with `pageMore` every page up to it. */
const windowSql = (query: QueryShape) => (query.pageMore ? `limit lim.n * least(pg.n, ${MORE_PAGES})` : "limit lim.n offset (pg.n - 1) * lim.n");

export interface QueryRow {
  block: string;
  prop: string;
  limit: number;
  page: number;
  total: number;
  items: unknown[];
}

export const toQueryResult = (row: QueryRow, params: Record<string, string> = {}): QueryList<unknown> => ({
  items: stripNulls(row.items),
  total: row.total,
  page: row.page,
  pageSize: row.limit,
  pages: row.limit > 0 ? Math.ceil(row.total / row.limit) : 0,
  params,
});

/**
 * A query's result as its component receives it, with every value that came wrapped with its references opened. The
 * published page and the editor's preview both read rows through this, so they can't differ (SAME-1, SAME-2).
 */
export const openQueryResult = (config: Pick<CmsConfig, "types" | "components">, row: QueryRow, params: Record<string, string> = {}): QueryList<unknown> => unwrapRich(config, toQueryResult(row, params));

/** The URL's parameters one query reads, as the address gave them: what a list keeps when it links to its next page. */
export const urlParamsGiven = (query: QueryShape, url: Readonly<Record<string, string>>): Record<string, string> => Object.fromEntries(urlParamsOf(query).flatMap((name) => (url[name] ? [[name, url[name]]] : [])));

/** The URL parameters one query reads: its page parameter and those its conditions take values from. */
function urlParamsOf(query: QueryShape): string[] {
  const names = new Set<string>([...(query.pageParam ? [query.pageParam] : []), ...(query.sort ? [query.sort.param] : []), ...(query.search && "url" in query.search ? [query.search.url] : []), ...(query.params ?? [])]);
  for (const condition of queryConditions(query)) for (const [, value] of comparisons(condition)) if (isSource(value) && "url" in value) names.add(value.url);
  return [...names];
}

/** Puts each query's result where its component reads it: the block's prop of that name. */
export function applyQueryRows(config: Pick<CmsConfig, "types" | "components">, blocks: Block[], rows: readonly QueryRow[], url: Readonly<Record<string, string>> = {}, pageQueries: Readonly<Record<string, QueryList<unknown>>> = {}): void {
  const byBlock = new Map(rows.map((row) => [`${row.block}/${row.prop}`, row]));
  for (const block of walkBlocks(blocks)) {
    for (const [prop, field] of Object.entries(config.components.get(block.type)?.props ?? {})) {
      // A prop that reads one of the page's own queries gets its result, the same for every block that reads it.
      if (isPageQuery(field)) {
        block.props[prop] = pageQueries[field.pageQuery] ?? emptyQueryResult();
        continue;
      }
      if (!isQuery(field)) continue;
      const row = byBlock.get(`${block.id}/${prop}`);
      block.props[prop] = row ? openQueryResult(config, row, urlParamsGiven(field.query, url)) : emptyQueryResult();
    }
  }
}

