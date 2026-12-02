import { ConfigError, expandProjection, type CmsConfig } from "./config";
import { fieldsOf, isQuery, isRef, itemOf, type AnyField, type LooseSelect, type QueryReferences, type QueryShape, type QueryWhere, type QueryCondition, type QueryList } from "./fields";
import { isSource, parseWhere, type Cond, comparisons } from "./where";
import { columnType, searchable } from "./names";
import { type Block, walkBlocks } from "./blocks";

// Query props as the schema declares them: where they are, and the checks a config's queries must pass.

type Config = Pick<CmsConfig, "types" | "components" | "maxDepth"> & Partial<Pick<CmsConfig, "pages" | "codePages">>;

/** Each query's wheres, parsed once for each type it reads: what the statement compiles. */
const parsed = new WeakMap<QueryShape, Map<string, Cond>>();

/** The block a page type's own queries run for: one per page, with no props (NEEDS-2). */
export const PAGE_BLOCK = "$page";

export const pageComponent = (pageType: string) => `$page:${pageType}`;

/** A component prop that is a query. */
export interface QuerySite {
  component: string;
  prop: string;
  query: QueryShape;
}

export function querySites(config: Pick<CmsConfig, "components"> & Partial<Pick<CmsConfig, "pages" | "codePages">>): QuerySite[] {
  const sites: QuerySite[] = [];
  for (const def of config.components.values()) {
    for (const [prop, field] of Object.entries(def.props)) if (isQuery(field)) sites.push({ component: def.name, prop, query: field.query });
  }
  // A page type's own queries run once per page, as the queries of one block that stands for the page.
  // A code page's the same way (ROUTE-1): its name is no page type's.
  for (const def of [...(config.pages?.values() ?? []), ...(config.codePages?.values() ?? [])]) {
    for (const [name, field] of Object.entries((def as { queries?: Record<string, AnyField> }).queries ?? {})) if (isQuery(field)) sites.push({ component: pageComponent(def.name), prop: name, query: field.query });
  }
  return sites;
}

const holdsQuery = (field: AnyField): boolean => {
  if (isQuery(field)) return true;
  const item = itemOf(field);
  return item ? holdsQuery(item) : Object.values(fieldsOf(field) ?? {}).some(holdsQuery);
};

/** A component's props, or none for a page's own queries. */
export const propsOf = (config: Pick<CmsConfig, "components">, component: string): Record<string, AnyField> => config.components.get(component)?.props ?? {};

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
    const props = propsOf(config, component);
    const checkValue = (value: unknown) => {
      if (isSource(value) && "prop" in value && !(value.prop in props)) throw new ConfigError(`${where} filters by prop "${value.prop}", which ${component.startsWith("$page:") ? "a page's query can't read" : "the component doesn't have"}.`);
    };
    const fail = (message: string): never => {
      throw new ConfigError(`${where} ${message}.`);
    };
    for (const name of Object.keys(query.byType)) if (!query.targets.includes(name)) fail(`has conditions for "${name}", which it doesn't read`);
    for (const name of Object.keys(query.selectByType ?? {})) if (!query.targets.includes(name)) fail(`selects fields of "${name}", which it doesn't read`);
    if (query.types) checkValue(query.types);
    if (query.targets.length > 1 && query.sort) fail("reads several types, so it can't take its order from the URL");
    const sortTypes = new Map<string, string>();
    for (const name of query.targets) {
      const target = config.types.get(name);
      if (!target) throw new ConfigError(`${where} reads unknown type "${name}".`);
      expandProjection(config, name, selectOf(query, name), where);
      for (const each of [query.where, query.byType[name] ?? {}, ...query.tiers]) parseWhere(config, name, each, { fail, value: checkValue });
      const sortable = (field: string) => {
        if (field === "id" || field === PUBLISHED_AT) return;
        const def = target.fields[field];
        if (!def || columnType(def) === "jsonb") fail(`can't sort by "${field}"${query.targets.length > 1 ? ` of "${name}"` : ""}`);
        const type = columnType(def!);
        if ((sortTypes.get(field) ?? type) !== type) fail(`sorts by "${field}", which isn't the same kind of value in every type it reads`);
        sortTypes.set(field, type);
      };
      for (const field of Object.keys(query.orderBy)) sortable(field);
      for (const order of Object.values(query.sort?.options ?? {})) for (const field of Object.keys(order)) sortable(field);
    }
    if (query.sort && !(query.sort.default in query.sort.options)) throw new ConfigError(`${where} sorts by "${query.sort.default}" by default, which is not one of its orders.`);
    if (typeof query.limit === "object" && props[query.limit.prop]?.kind !== "number") throw new ConfigError(`${where} takes its limit from "${query.limit.prop}", which is not a number prop.`);
    if (query.search) {
      checkValue(query.search);
      for (const name of query.targets) if (!searchable(config.types.get(name)!.fields)) throw new ConfigError(`${where} searches "${name}", which has no text to search.`);
    }
  }
}

/** What a query reads of one of its types: its own select, and that type's own fields. */
export const selectOf = (query: QueryShape, target: string): LooseSelect => ({ ...(query.select as object), ...(query.selectByType?.[target] as object | undefined) }) as LooseSelect;

/** Sorts by when an entry was last published, in any type. */
export const PUBLISHED_AT = "$publishedAt";

function parsedOf(config: Config, site: QuerySite, key: string, target: string, where: QueryWhere): Cond {
  let byKey = parsed.get(site.query);
  if (!byKey) parsed.set(site.query, (byKey = new Map()));
  let cond = byKey.get(key);
  if (!cond) byKey.set(key, (cond = parseWhere(config, target, where, { fail: (message) => { throw new ConfigError(`Query "${site.component}.${site.prop}" ${message}.`); } })));
  return cond;
}

/** A query's conditions on one of the types it reads: its own, and those for that type alone. */
export function whereOf(config: Config, site: QuerySite, target = site.query.target): Cond {
  const own = parsedOf(config, site, target, target, site.query.where);
  const extra = site.query.byType[target];
  return extra ? { kind: "all", items: [own, parsedOf(config, site, `${target}/type`, target, extra)] } : own;
}

/** A query's tiers, parsed for one of the types it reads. */
export const tiersOf = (config: Config, site: QuerySite, target = site.query.target): Cond[] => site.query.tiers.map((tier, index) => parsedOf(config, site, `${target}/tier${index}`, target, tier));

/** Every where a query has: its own, each type's, each tier. */
export const wheresOf = (query: QueryShape): QueryWhere[] => [query.where, ...Object.values(query.byType), ...query.tiers];

/** Every type a query's result depends on: those it reads, and those its conditions read through references. */
export function queryTypes(config: Pick<CmsConfig, "types">, query: QueryShape): string[] {
  const out = new Set(query.targets);
  for (const target of query.targets) for (const where of [query.where, query.byType[target] ?? {}, ...query.tiers]) for (const type of joinedTypes(config, target, where)) out.add(type);
  return [...out];
}

/** Every condition of a query, in each of its wheres. */
export const queryConditions = (query: QueryShape): QueryCondition[] => wheresOf(query).flatMap(everyCondition);

/** The types a where reads beyond its own: through references (dotted names) and in `$references`. */
export function joinedTypes(config: Pick<CmsConfig, "types">, typeName: string, where: QueryWhere): string[] {
  const out = new Set<string>();
  const fields = config.types.get(typeName)?.fields ?? {};
  for (const [name, given] of Object.entries(where)) {
    if (given === undefined) continue;
    if (name === "$or" || name === "$and") for (const each of given as QueryWhere[]) for (const type of joinedTypes(config, typeName, each)) out.add(type);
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

export const emptyQueryResult = (): QueryList<never> => ({ items: [], total: 0, page: 1, pages: 0, pageSize: 0, params: {} });

/** What the queries of a block tree depend on besides the database: the props they read. The editor re-runs them when this changes. */
export function queryInputsOf(config: Pick<CmsConfig, "components">, blocks: readonly Block[]): unknown[] {
  const inputs: unknown[] = [];
  for (const block of walkBlocks(blocks)) {
    for (const [prop, field] of Object.entries(config.components.get(block.type)?.props ?? {})) {
      if (!isQuery(field)) continue;
      const read = new Set<string>();
      for (const condition of queryConditions(field.query)) for (const [, value] of comparisons(condition)) if (isSource(value) && "prop" in value) read.add(value.prop);
      if (typeof field.query.limit === "object") read.add(field.query.limit.prop);
      if (field.query.types) read.add(field.query.types.prop);
      inputs.push([block.id, prop, [...read].sort().map((name) => block.props[name] ?? null)]);
    }
  }
  return inputs;
}

/** The URL parameters any query reads. A page cache varies on these and on nothing else in the query string. */
export function queryUrlParams(config: Pick<CmsConfig, "components">): string[] {
  const names = new Set<string>();
  for (const { query } of querySites(config)) {
    if (query.pageParam) names.add(query.pageParam);
    if (query.sort) names.add(query.sort.param);
    if (query.search && "url" in query.search) names.add(query.search.url);
    for (const name of query.params ?? []) names.add(name);
    for (const condition of queryConditions(query)) for (const [, value] of comparisons(condition)) if (isSource(value) && "url" in value) names.add(value.url);
  }
  return [...names].sort();
}

/** Every condition in a where, however nested: in `$or` and in `$references`. */
export function everyCondition(where: QueryWhere): QueryCondition[] {
  const out: QueryCondition[] = [];
  for (const [name, given] of Object.entries(where)) {
    if (given === undefined) continue;
    if (name === "$or" || name === "$and") for (const each of given as QueryWhere[]) out.push(...everyCondition(each));
    else if (name === "$references") out.push(...everyCondition((given as QueryReferences).where ?? {}));
    else out.push(given as QueryCondition);
  }
  return out;
}
