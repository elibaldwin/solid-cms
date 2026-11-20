import type { Block } from "../schema/blocks";
import { walkBlocks } from "../schema/blocks";
import { stripNulls } from "../content/resolve";
import { expandProjection, type CmsConfig } from "../schema/config";
import { isPageQuery, isQuery, type AnyField, type QueryList, type QueryList_, type QueryShape, type QueryValue } from "../schema/fields";
import { comparisons, isSource } from "../schema/where";
import { literal, quote, columnName, tableName, type Stage } from "../schema/names";
import { projectionObject } from "./plan";
import { searchDocument, searchQuery } from "./search";
import { compileCond, stageSql, type Compile, type ValueSql } from "./where";
import { type QuerySite, querySites, whereOf, propsOf, emptyQueryResult, everyCondition } from "../schema/queries";

type Config = Pick<CmsConfig, "types" | "components" | "maxDepth"> & Partial<Pick<CmsConfig, "pages">>;

/** Where the statement finds what a query depends on. Each is a SQL expression. */
export interface QueryInputs {
  /** A FROM item named `b` whose `value` column holds each block of one component, as jsonb with its id and props. */
  rows: (component: string) => string;
  /** The URL's parameters, as a jsonb object of strings. */
  url: string;
  /** A field of the page ("id" for its id), as text. */
  page: (name: string) => string;
}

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

/** A list as a SQL text array, or null when it comes from a prop that isn't set (which then doesn't filter). */
function listSql(value: QueryList_): { sql: string; fixed: boolean } {
  if (Array.isArray(value)) return { sql: `array[${value.map((each) => literal(String(each))).join(", ") || "null"}]::text[]`, fixed: true };
  // A list prop: its values, or for a list of references, their ids (resolved or not).
  const prop = (value as { prop: string }).prop;
  return {
    sql: `((select nullif(array_agg(coalesce(v.value->>'id', v.value #>> '{}')), '{}') from jsonb_array_elements(case when jsonb_typeof(b.value->'props'->${literal(prop)}) = 'array' then b.value->'props'->${literal(prop)} else '[]'::jsonb end) v)::text[])`,
    fixed: false,
  };
}

/** Values as a query reads them: written out, or from the block's props, the URL and the page. */
function sourceValues(props: Record<string, AnyField>, inputs: QueryInputs): ValueSql {
  return {
    value(value, type) {
      const { sql, fixed } = valueSql(value, props, inputs);
      return { sql: typed(sql, type), text: sql, fixed };
    },
    list(value) {
      return { ...listSql(value), asText: true };
    },
  };
}

function whereSql(cx: Compile, config: Config, site: QuerySite, alias: string, stage: Stage, inputs: QueryInputs): string {
  const props = propsOf(config, site.component);
  const parts = [stageSql(cx, site.query.target, alias, stage), compileCond(cx, whereOf(config, site), alias, stage, sourceValues(props, inputs))];
  if (site.query.search) {
    // The words a reader typed: empty or missing means no word filter, as for any other filter from the URL.
    const { sql } = valueSql(site.query.search, props, inputs);
    const document = searchDocument(config.types.get(site.query.target)!.fields, alias)!;
    parts.push(`(coalesce(${sql}, '') = '' or ${document} @@ ${searchQuery(sql)})`);
  }
  return parts.join(" and ");
}

function orderSql(site: QuerySite, alias: string, inputs: QueryInputs): string {
  const column = (name: string) => (name === "id" ? `${alias}.entry_id` : `${alias}.${quote(columnName(name))}`);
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
export function queriesSql(cx: Compile, config: Config, stage: Stage, inputs: QueryInputs): string {
  const sites = querySites(config);
  if (sites.length === 0) return "'[]'::jsonb";
  const selects = sites.map((site) => {
    const { query } = site;
    const table = quote(tableName(query.target));
    const props = propsOf(config, site.component);
    const limit =
      typeof query.limit === "number"
        ? String(Math.max(0, Math.floor(query.limit)))
        : `least(greatest(coalesce(floor(${typed(valueSql({ prop: query.limit.prop }, props, inputs).sql, "float8")})::int, ${Math.floor(query.limit.default)}), 0), ${Math.floor(query.limit.max)})`;
    const pageText = query.pageParam ? `(${inputs.url}->>${literal(query.pageParam)})` : undefined;
    const page = pageText ? `(case when ${pageText} ~ '^[0-9]{1,6}$' then greatest(${pageText}::int, 1) else 1 end)` : "1";
    const counted = cx.alias();
    const listed = cx.alias();
    const projection = expandProjection(config, query.target, query.select, `Query "${site.component}.${site.prop}"`);
    const items = `(select coalesce(jsonb_agg(x.data order by x.rn), '[]'::jsonb) from (select ${projectionObject(cx, projection, listed, stage)} as data, row_number() over (order by ${orderSql(site, listed, inputs)}) as rn from ${table} ${listed} where ${whereSql(cx, config, site, listed, stage, inputs)} order by ${orderSql(site, listed, inputs)} limit lim.n offset (pg.n - 1) * lim.n) x)`;
    const total = `(select count(*)::int from ${table} ${counted} where ${whereSql(cx, config, site, counted, stage, inputs)})`;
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
  for (const condition of everyCondition(query.where)) for (const [, value] of comparisons(condition)) if (isSource(value) && "url" in value) names.add(value.url);
  return [...names];
}

/** Puts each query's result where its component reads it: the block's prop of that name. */
export function applyQueryRows(config: Pick<CmsConfig, "components">, blocks: Block[], rows: readonly QueryRow[], url: Readonly<Record<string, string>> = {}, pageQueries: Readonly<Record<string, QueryList<unknown>>> = {}): void {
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
      const params = Object.fromEntries(urlParamsOf(field.query).flatMap((name) => (url[name] ? [[name, url[name]]] : [])));
      block.props[prop] = row ? toQueryResult(row, params) : emptyQueryResult();
    }
  }
}

