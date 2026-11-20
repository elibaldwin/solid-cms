import type { Block } from "../content/blocks";
import { walkBlocks } from "../content/blocks";
import { stripNulls } from "../content/resolve";
import { ConfigError, expandProjection, type CmsConfig } from "../schema/config";
import { fieldsOf, isPageQuery, isQuery, isRef, itemOf, type AnyField, type QueryCondition, type QueryList, type QueryList_, type QueryReferences, type QueryShape, type QuerySource, type QueryValue, type QueryWhere } from "../schema/fields";
import { REFS, columnType, literal, quote, columnName, tableName, type Stage } from "../storage/names";
import { nextAlias, projectionObject } from "./plan";
import { searchDocument, searchQuery } from "./search";

type Config = Pick<CmsConfig, "types" | "components" | "maxDepth"> & Partial<Pick<CmsConfig, "pages">>;

/** The block a page type's own queries run for: one per page, with no props (NEEDS-2). */
export const PAGE_BLOCK = "$page";
export const pageComponent = (pageType: string) => `$page:${pageType}`;
/** A component's props, or none for a page's own queries. */
const propsOf = (config: Pick<CmsConfig, "components">, component: string): Record<string, AnyField> => config.components.get(component)?.props ?? {};

/** Every condition in a where, however nested: in `$or` and in `$references`. */
export function everyCondition(where: QueryWhere): QueryCondition[] {
  const out: QueryCondition[] = [];
  for (const [name, given] of Object.entries(where)) {
    if (given === undefined) continue;
    if (name === "$or") for (const each of given as QueryWhere[]) out.push(...everyCondition(each));
    else if (name === "$references") out.push(...everyCondition((given as QueryReferences).where ?? {}));
    else out.push(given as QueryCondition);
  }
  return out;
}

/** A where's conditions on fields (its own, or through a reference with a dotted name), without `$or` and `$references`. */
export const fieldConditions = (where: QueryWhere): [string, QueryCondition][] =>
  Object.entries(where).filter(([name, condition]) => name !== "$or" && name !== "$references" && condition !== undefined) as [string, QueryCondition][];

/** A component prop that is a query. */
export interface QuerySite {
  component: string;
  prop: string;
  query: QueryShape;
}

export function querySites(config: Pick<CmsConfig, "components"> & Partial<Pick<CmsConfig, "pages">>): QuerySite[] {
  const sites: QuerySite[] = [];
  for (const def of config.components.values()) {
    for (const [prop, field] of Object.entries(def.props)) if (isQuery(field)) sites.push({ component: def.name, prop, query: field.query });
  }
  // A page type's own queries run once per page, as the queries of one block that stands for the page.
  for (const def of config.pages?.values() ?? []) {
    for (const [name, field] of Object.entries((def as { queries?: Record<string, AnyField> }).queries ?? {})) if (isQuery(field)) sites.push({ component: pageComponent(def.name), prop: name, query: field.query });
  }
  return sites;
}

const isSource = (value: unknown): value is QuerySource => typeof value === "object" && value !== null && !Array.isArray(value);
const conditionsOf = (condition: QueryCondition): [operator: string, value: QueryValue | QueryList_][] =>
  typeof condition === "object" && condition !== null && !("prop" in condition) && !("url" in condition) && !("page" in condition)
    ? (Object.entries(condition).filter(([, value]) => value !== undefined) as [string, QueryValue | QueryList_][])
    : [["eq", condition as QueryValue]];
const LIST_OPERATORS = ["in", "hasAny", "hasAll"];

const holdsQuery = (field: AnyField): boolean => {
  if (isQuery(field)) return true;
  const item = itemOf(field);
  return item ? holdsQuery(item) : Object.values(fieldsOf(field) ?? {}).some(holdsQuery);
};

/** Checks one where against its type: fields, operators, references followed, and the nesting of `$or` and `$references`. */
function checkWhere(config: Config, typeName: string, given: QueryWhere, where: string, checkValue: (value: unknown) => void, depth: number): void {
  const target = config.types.get(typeName);
  if (!target) throw new ConfigError(`${where} reads unknown type "${typeName}".`);
  if (depth > 2) throw new ConfigError(`${where} nests conditions more than two references deep.`);
  for (const [name, condition] of Object.entries(given)) {
    if (condition === undefined) continue;
    if (name === "$or") {
      if (!Array.isArray(condition) || condition.length === 0) throw new ConfigError(`${where} has an $or that isn't a list of conditions.`);
      for (const each of condition as QueryWhere[]) checkWhere(config, typeName, each, where, checkValue, depth);
      continue;
    }
    if (name === "$references") {
      const references = condition as QueryReferences;
      for (const component of references.components ?? []) if (!config.components.has(component)) throw new ConfigError(`${where} counts references from "${component}", which is not a component.`);
      checkWhere(config, references.type, references.where ?? {}, where, checkValue, depth + 1);
      continue;
    }
    const [head, ...rest] = name.split(".");
    const field = head === "id" ? undefined : target.fields[head!];
    if (head !== "id" && !field) throw new ConfigError(`${where} filters on "${name}", which "${typeName}" doesn't have.`);
    if (rest.length > 0) {
      if (!field || field.kind !== "ref" || !isRef(field) || field.targets.length !== 1) throw new ConfigError(`${where} filters through "${head}", which is not a reference to one type.`);
      checkWhere(config, field.targets[0]!, { [rest.join(".")]: condition }, where, checkValue, depth + 1);
      continue;
    }
    for (const [operator, value] of conditionsOf(condition as QueryCondition)) {
      checkValue(value);
      if (!["eq", "ne", "gt", "gte", "lt", "lte", "contains", "has", ...LIST_OPERATORS].includes(operator)) throw new ConfigError(`${where} uses unknown operator "${operator}".`);
      if (LIST_OPERATORS.includes(operator) && !(Array.isArray(value) || (isSource(value) && "prop" in value))) throw new ConfigError(`${where} gives "${operator}" on "${name}" something that isn't a list or a list prop.`);
      const isList = field?.kind === "refs" || (field !== undefined && field.kind === "array");
      if (field?.kind === "refs" && !["has", "hasAny", "hasAll"].includes(operator)) throw new ConfigError(`${where} filters the list "${name}": use { has: … }, { hasAny: … } or { hasAll: … }.`);
      if (field && field.kind === "array" && operator !== "hasAny" && operator !== "hasAll") throw new ConfigError(`${where} filters the list "${name}": use { hasAny: … } or { hasAll: … }.`);
      if (field && !isList && (operator === "has" || operator === "hasAny" || operator === "hasAll" || columnType(field) === "jsonb")) throw new ConfigError(`${where} can't filter on "${name}" with "${operator}".`);
    }
  }
}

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
    const props = propsOf(config, component);
    const checkValue = (value: unknown) => {
      if (isSource(value) && "prop" in value && !(value.prop in props)) throw new ConfigError(`${where} filters by prop "${value.prop}", which ${component.startsWith("$page:") ? "a page's query can't read" : "the component doesn't have"}.`);
    };
    checkWhere(config, query.target, query.where, where, checkValue, 0);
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

/** A row's stage condition, for a type's table under `alias`: published, or the draft with the published row as fallback. */
function stageSql(typeName: string, alias: string, stage: Stage): string {
  if (stage === "published") return `${alias}.stage = 'published'`;
  const other = nextAlias();
  return `(${alias}.stage = 'draft' or not exists (select 1 from ${quote(tableName(typeName))} ${other} where ${other}.entry_id = ${alias}.entry_id and ${other}.stage = 'draft'))`;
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

/** The conditions of a where on one type's rows under `alias`, joined with "and"; "true" when there are none. */
function whereParts(config: Config, typeName: string, where: QueryWhere, alias: string, stage: Stage, inputs: QueryInputs, props: Record<string, AnyField>): string {
  const target = config.types.get(typeName)!;
  const parts: string[] = [];
  for (const [name, given] of Object.entries(where)) {
    if (given === undefined) continue;
    if (name === "$or") {
      parts.push(`(${(given as QueryWhere[]).map((each) => `(${whereParts(config, typeName, each, alias, stage, inputs, props)})`).join(" or ")})`);
      continue;
    }
    if (name === "$references") {
      // Entries that reference an entry matching the conditions: a join on the reference index, not a scan.
      const references = given as QueryReferences;
      const link = nextAlias();
      const other = nextAlias();
      const sites = (references.components ?? []).map((component) => `left(${link}.site, ${component.length + 2}) = ${literal(`@${component}.`)}`);
      parts.push(
        `exists (select 1 from ${REFS} ${link} join ${quote(tableName(references.type))} ${other} on ${other}.entry_id = ${link}.target_id where ${link}.source_id = ${alias}.entry_id and ${link}.stage = ${alias}.stage${sites.length > 0 ? ` and (${sites.join(" or ")})` : ""} and ${stageSql(references.type, other, stage)} and ${whereParts(config, references.type, references.where ?? {}, other, stage, inputs, props)})`,
      );
      continue;
    }
    const [head, ...rest] = name.split(".");
    const field = head === "id" ? undefined : target.fields[head!];
    if (rest.length > 0 && field && isRef(field)) {
      // A condition on a field of the referenced entry.
      const inner = field.targets[0]!;
      const other = nextAlias();
      parts.push(`exists (select 1 from ${quote(tableName(inner))} ${other} where ${other}.entry_id = ${alias}.${quote(columnName(head!))} and ${stageSql(inner, other, stage)} and ${whereParts(config, inner, { [rest.join(".")]: given }, other, stage, inputs, props)})`);
      continue;
    }
    const type = field && !isRef(field) ? columnType(field) : "text";
    const column = name === "id" ? `${alias}.entry_id` : `${alias}.${quote(columnName(name))}`;
    for (const [operator, value] of conditionsOf(given as QueryCondition)) {
      if (LIST_OPERATORS.includes(operator)) {
        const list = listSql(value as QueryList_);
        let test: string;
        if (field?.kind === "refs") {
          const link = nextAlias();
          const matching = `(select count(distinct ${link}.target_id) from ${REFS} ${link} where ${link}.source_id = ${alias}.entry_id and ${link}.stage = ${alias}.stage and ${link}.path = ${literal(name)} and ${link}.target_id = any(${list.sql}))`;
          test = operator === "hasAll" ? `${matching} = cardinality(array(select distinct unnest(${list.sql})))` : `${matching} > 0`;
        } else if (operator === "in") test = `${column}::text = any(${list.sql})`;
        else test = `coalesce(${column}, '[]'::jsonb) ${operator === "hasAll" ? "?&" : "?|"} ${list.sql}`;
        parts.push(list.fixed ? test : `(${list.sql} is null or ${test})`);
        continue;
      }
      const { sql, fixed } = valueSql(value as QueryValue, props, inputs);
      const typedValue = typed(sql, type);
      let test: string;
      if (operator === "has") {
        const link = nextAlias();
        test = `exists (select 1 from ${REFS} ${link} where ${link}.source_id = ${alias}.entry_id and ${link}.stage = ${alias}.stage and ${link}.path = ${literal(name)} and ${link}.target_id = ${sql})`;
      } else if (operator === "contains") test = `${column} ilike '%' || ${sql} || '%'`;
      else test = `${column} ${operators[operator]} ${typedValue}`;
      // A filter whose value isn't given (an unset prop, a URL without the parameter) doesn't filter.
      parts.push(fixed ? test : `(${typedValue} is null or ${test})`);
    }
  }
  return parts.length > 0 ? parts.join(" and ") : "true";
}

function whereSql(config: Config, site: QuerySite, alias: string, stage: Stage, inputs: QueryInputs): string {
  const props = propsOf(config, site.component);
  const parts = [stageSql(site.query.target, alias, stage), whereParts(config, site.query.target, site.query.where, alias, stage, inputs, props)];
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
export function queriesSql(config: Config, stage: Stage, inputs: QueryInputs): string {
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
  for (const condition of everyCondition(query.where)) for (const [, value] of conditionsOf(condition)) if (isSource(value) && "url" in value) names.add(value.url);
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

const TYPE_TAG = "type:";

/**
 * The cache tag a query's result depends on. A query that filters on one entry of a reference field depends only on
 * entries with that reference ("type:article:section=news"); any other query depends on every entry of the type.
 */
function tagOf(site: QuerySite, target: Record<string, AnyField>, read: (source: QuerySource) => unknown): string {
  for (const [name, condition] of fieldConditions(site.query.where)) {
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
export function queryTags(config: Pick<CmsConfig, "types" | "components"> & Partial<Pick<CmsConfig, "pages">>, blocks: readonly Block[], context: { url: Readonly<Record<string, string>>; page: Readonly<Record<string, unknown>> }, pageType?: string): string[] {
  const tags = new Set<string>();
  const add = (site: QuerySite, read: (source: QuerySource) => unknown) => {
    tags.add(tagOf(site, config.types.get(site.query.target)?.fields ?? {}, read));
    // What the query reads through references changes its result too.
    for (const type of joinedTypes(config, site.query.target, site.query.where)) tags.add(`${TYPE_TAG}${type}`);
  };
  for (const block of walkBlocks(blocks)) {
    const def = config.components.get(block.type);
    for (const [prop, field] of Object.entries(def?.props ?? {})) {
      if (!isQuery(field)) continue;
      add({ component: block.type, prop, query: field.query }, (source) => ("prop" in source ? (block.props[source.prop] ?? def?.props[source.prop]?.options.default) : "url" in source ? context.url[source.url] : context.page[source.page]));
    }
  }
  const page = pageType ? config.pages?.get(pageType) : undefined;
  for (const [name, field] of Object.entries(page?.queries ?? {})) {
    if (isQuery(field)) add({ component: pageComponent(pageType!), prop: name, query: field.query }, (source) => ("page" in source ? context.page[source.page] : "url" in source ? context.url[source.url] : undefined));
  }
  return [...tags];
}

/** The types a where reads beyond its own: through references (dotted names) and in `$references`. */
function joinedTypes(config: Pick<CmsConfig, "types">, typeName: string, where: QueryWhere): string[] {
  const out = new Set<string>();
  const fields = config.types.get(typeName)?.fields ?? {};
  for (const [name, given] of Object.entries(where)) {
    if (given === undefined) continue;
    if (name === "$or") for (const each of given as QueryWhere[]) for (const type of joinedTypes(config, typeName, each)) out.add(type);
    else if (name === "$references") {
      const references = given as QueryReferences;
      out.add(references.type);
      for (const type of joinedTypes(config, references.type, references.where ?? {})) out.add(type);
    } else if (name.includes(".")) {
      const field = fields[name.split(".")[0]!];
      if (field && isRef(field)) for (const target of field.targets) out.add(target);
    }
  }
  return [...out];
}

/** The tags an entry answers to, if any component queries its type: the type, and the type with each entry it references. */
export function entryTags(config: Pick<CmsConfig, "types" | "components">, type: string, data: Record<string, unknown> | undefined): string[] {
  if (!querySites(config).some((site) => site.query.target === type || joinedTypes(config, site.query.target, site.query.where).includes(type))) return [];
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
    for (const condition of everyCondition(query.where)) for (const [, value] of conditionsOf(condition)) if (isSource(value) && "url" in value) names.add(value.url);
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
      for (const condition of everyCondition(field.query.where)) for (const [, value] of conditionsOf(condition)) if (isSource(value) && "prop" in value) read.add(value.prop);
      if (typeof field.query.limit === "object") read.add(field.query.limit.prop);
      inputs.push([block.id, prop, [...read].sort().map((name) => block.props[name] ?? null)]);
    }
  }
  return inputs;
}
