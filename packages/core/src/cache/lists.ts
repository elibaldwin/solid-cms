import type { Db, Queryable } from "../db/types";
import { walkBlocks, type Block } from "../schema/blocks";
import { expandProjection, type CmsConfig, type Projection } from "../schema/config";
import { isRef, type AnyField, type QueryList_, type QueryValue } from "../schema/fields";
import { ENTRIES, REFS, columnName, columnType, literal, quote, tableName } from "../schema/names";
import { pageComponent, querySites, selectOf, tiersOf, whereOf, type QuerySite } from "../schema/queries";
import { isSource, parseWhere, type Cond } from "../schema/where";
import { seconds } from "../schema/lifetimes";
import { changedFields, shortHash, type EntryChange } from "./deps";

// DEPS-2: a list (a query prop, a page's query) is one tag, or, when it is filtered by a value, one tag for each value
// it is filtered by: "l:<list>" or "l:<list>:<value>". A change purges a list when it could join or leave it, or changes
// a field the list filters on, sorts by or shows: of an entry the list reads, or of one it reaches through references.

type Config = Pick<CmsConfig, "types" | "components" | "maxDepth"> & Partial<Pick<CmsConfig, "pages" | "codePages">>;

const LIST_TAG = "l:";

/** The condition a list is keyed by: a field of its entries (or, `via`, of the entries they reference) against a value. */
interface Test {
  field: string;
  value: QueryValue | QueryList_;
  /** Compared as a list (in, hasAny, hasAll), whose values are each a key. */
  list: boolean;
}

/**
 * What a list is keyed by: one test, or, for a list with tiers, every test of its tiers, any of which an entry passes to
 * be in it. A tier's value the page doesn't give matches nothing (`strict`), so it adds no key.
 */
interface Key {
  tests: Test[];
  strict: boolean;
  via?: { type: string; components: readonly string[] };
}

interface Read {
  fields: Set<string>;
  /** Changed by any publish: searched, or filtered by what it reaches through references in a way no key follows. */
  always: boolean;
}

export interface ListSite {
  site: QuerySite;
  tag: string;
  key?: Key;
  /** What each type it lists reads of its entries. */
  targets: Map<string, Read>;
  /** What it reads of the types it reaches through references, and how many references away at most. */
  reached: Map<string, Read & { depth: number }>;
  /** How stale it may be, in seconds (FRESH-2): then it has no tag, and nothing purges a page for it. */
  tolerance?: number;
}

const KEYED = new Set(["eq", "has", "in", "hasAny", "hasAll"]);
const conjuncts = (cond: Cond): Cond[] => (cond.kind === "all" ? cond.items : [cond]);
const isGiven = (value: unknown) => isSource(value) || (typeof value === "object" && value !== null && !Array.isArray(value));

/** A list's key: a condition of its own where, never inside an "or", on a value from a prop, the page or the URL. */
function keyOf(config: Config, site: QuerySite): Key | undefined {
  const fail = (message: string): never => {
    throw new Error(message);
  };
  const own = parseWhere(config, site.query.target, site.query.where, { fail });
  const direct = (cond: Cond): Test | undefined => {
    if (cond.kind !== "test" || cond.path.length > 0 || !KEYED.has(cond.op) || !isGiven(cond.value)) return undefined;
    // A time's text isn't the same as the column's, so it isn't a key.
    if (cond.on && !isRef(cond.on) && columnType(cond.on) === "timestamptz") return undefined;
    return { field: cond.field, value: cond.value, list: cond.op === "in" || cond.op === "hasAny" || cond.op === "hasAll" };
  };
  for (const cond of conjuncts(own)) {
    const test = direct(cond);
    if (test) return { tests: [test], strict: false };
  }
  for (const cond of conjuncts(own)) {
    if (cond.kind !== "references") continue;
    for (const inner of conjuncts(cond.where)) {
      const test = direct(inner);
      if (test) return { tests: [test], strict: false, via: { type: cond.type, components: cond.components } };
    }
  }
  // Tests an entry passes one of to be in the list: one of an "and", every one of an "or".
  const anyOf = (cond: Cond): Test[] | undefined => {
    if (cond.kind === "all") return cond.items.map(anyOf).find((each) => each !== undefined);
    if (cond.kind === "any") {
      const each = cond.items.map(anyOf);
      return each.length > 0 && each.every((tests) => tests !== undefined) ? (each.flat() as Test[]) : undefined;
    }
    const test = direct(cond);
    return test && [test];
  };
  const tiers = site.query.tiers.map((tier) => anyOf(parseWhere(config, site.query.target, tier, { fail })));
  if (tiers.length > 0 && tiers.every((tests) => tests !== undefined)) return { tests: tiers.flat() as Test[], strict: true };
  return undefined;
}

const sites = new WeakMap<object, ListSite[]>();

/** Every list of the config, with what it reads. */
export function listSites(config: Config): ListSite[] {
  let found = sites.get(config);
  if (found) return found;
  found = querySites(config).map((site) => {
    const targets = new Map<string, Read>();
    const reached = new Map<string, Read & { depth: number }>();
    const reach = (type: string, depth: number, fields: Iterable<string>, always = false) => {
      const read = reached.get(type) ?? { fields: new Set<string>(), always: false, depth: 0 };
      for (const field of fields) read.fields.add(field);
      read.always ||= always;
      read.depth = Math.max(read.depth, depth);
      reached.set(type, read);
    };
    const shown = (projection: Projection, depth: number, into: Set<string>) => {
      for (const field of projection.fields) into.add(field);
      for (const ref of projection.refs) {
        into.add(ref.name);
        for (const variant of ref.variants) {
          const fields = new Set<string>();
          shown(variant, depth + 1, fields);
          reach(variant.type, depth + 1, fields);
        }
      }
      if ((projection.counts?.length ?? 0) > 0) into.add("blocks");
      for (const rich of projection.rich) {
        const asset = new Set<string>();
        shown(rich.asset, depth + 1, asset);
        reach(rich.asset.type, depth + 1, asset);
        for (const page of rich.pages) reach(page, depth + 1, ["path"]);
        for (const each of rich.sites) {
          for (const variant of each.variants) {
            const fields = new Set<string>();
            shown(variant, depth + 1, fields);
            reach(variant.type, depth + 1, fields);
          }
        }
      }
    };
    /** The fields a condition reads of its own type, and what it reads beyond. */
    const filters = (cond: Cond, depth: number, into: Set<string>): boolean => {
      if (cond.kind === "all" || cond.kind === "any") return cond.items.map((item) => filters(item, depth, into)).some(Boolean);
      if (cond.kind === "references") {
        // Which entries it references: its blocks', or any of its references' when no component is named.
        into.add("blocks");
        const inner = new Set<string>();
        const always = filters(cond.where, depth + 1, inner);
        reach(cond.type, depth + 1, inner, always);
        return cond.components.length === 0;
      }
      into.add(cond.path[0]?.field ?? cond.field);
      cond.path.forEach((step, index) => reach(step.to, depth + index + 1, [cond.path[index + 1]?.field ?? cond.field]));
      return false;
    };
    for (const target of site.query.targets) {
      const read: Read = { fields: new Set(), always: Boolean(site.query.search) };
      for (const cond of [whereOf(config, site, target), ...tiersOf(config, site, target)]) read.always = filters(cond, 0, read.fields) || read.always;
      // When an entry was first published ($publishedAt) changes only as it comes or goes, or as an import sets it.
      for (const field of [...Object.keys(site.query.orderBy), ...Object.values(site.query.sort?.options ?? {}).flatMap((order) => Object.keys(order))]) read.fields.add(field);
      shown(expandProjection(config, target, selectOf(site.query, target), `Query "${site.component}.${site.prop}"`), 0, read.fields);
      targets.set(target, read);
    }
    const tolerance = site.query.tolerance === undefined ? {} : { tolerance: seconds(site.query.tolerance, `Query "${site.component}.${site.prop}"'s tolerance`) };
    return { site, tag: `${LIST_TAG}${shortHash(`${site.component}.${site.prop}`)}`, key: keyOf(config, site), targets, reached, ...tolerance };
  });
  sites.set(config, found);
  return found;
}

/** A value as a tag holds it: as it is when it is short and plain, or else by its hash. */
const keyText = (value: string) => (/^[\w\-./:]{1,96}$/.test(value) ? value : `#${shortHash(value)}`);
const keyTag = (list: ListSite, value: string) => `${list.tag}:${keyText(value)}`;

/** An address as a list of addresses compares it: without the site's origin, a query or fragment, or a closing slash. */
const asPath = (value: string) => value.trim().replace(/^https?:\/\/[^/]+/, "").replace(/[?#].*$/, "").replace(/(.)\/+$/, "$1");

/** A field's value as text, as the statement compares it. */
function asText(field: AnyField | undefined, value: unknown): string | undefined {
  if (value === null || value === undefined || value === "") return undefined;
  if (typeof value === "object") {
    const id = (value as { id?: unknown }).id;
    return typeof id === "string" && id !== "" ? id : undefined;
  }
  const type = field && !isRef(field) ? columnType(field) : "text";
  const text = String(value);
  // What the statement can't read as the column's type doesn't filter, so it is no key.
  if (type === "float8") return /^-?[0-9]+(\.[0-9]+)?$/.test(text) ? String(Number(text)) : undefined;
  if (type === "boolean") return text === "true" || text === "false" ? text : undefined;
  if (type === "date") return /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(text) ? text : undefined;
  return text;
}

/** The values of a list given by a prop: one key of each item, read through the lists inside them for a dotted key. */
function propList(value: unknown, key?: string): unknown[] {
  const items = Array.isArray(value) ? value : typeof value === "string" ? [value] : [];
  if (!key) return items.map((item) => (typeof item === "object" && item !== null && "id" in item ? (item as { id: unknown }).id : item));
  let level: unknown[] = items;
  for (const part of key.split(".")) level = level.flatMap((item) => (typeof item === "object" && item !== null ? [(item as Record<string, unknown>)[part]] : [])).flatMap((each) => (Array.isArray(each) ? each : [each]));
  return level.filter((each) => typeof each === "string" || typeof each === "number");
}

/** The field a test compares, on the type that holds it. */
const keyField = (config: Config, test: Test, type: string) => config.types.get(type)?.fields[test.field];

/**
 * The tags of a list where it is read: its key's values, none when the list matches nothing for want of a value from
 * the page, or the list's own tag when its value isn't given and it doesn't filter.
 */
function readTags(config: Config, list: ListSite, read: (source: { prop: string } | { url: string } | { page: string }) => unknown, defaults: Record<string, AnyField>): string[] {
  const key = list.key;
  if (!key) return [list.tag];
  const type = key.via?.type ?? list.site.query.target;
  const tags = new Set<string>();
  for (const test of key.tests) {
    const { values, fixed } = testValues(config, test, type, read, defaults);
    // A value not given: in a tier it matches nothing; elsewhere it doesn't filter, unless it is the page's.
    if (values.length === 0 && !fixed && !key.strict) return [list.tag];
    for (const each of values) tags.add(keyTag(list, test.field === "path" ? asPath(each) : each));
  }
  return [...tags];
}

/** The values a test compares with where its list is read, and whether they are the page's own. */
function testValues(config: Config, key: Test, type: string, read: (source: { prop: string } | { url: string } | { page: string }) => unknown, defaults: Record<string, AnyField>): { values: string[]; fixed: boolean } {
  const field = keyField(config, key, type);
  const values: string[] = [];
  let fixed: boolean;
  const value = key.value as Record<string, unknown>;
  if (Array.isArray(key.value)) {
    fixed = true;
    values.push(...key.value.map(String));
  } else if (!key.list) {
    fixed = "page" in value;
    const raw = "prop" in value ? (read(value as { prop: string }) ?? defaults[value.prop as string]?.options.default) : read(value as { url: string } | { page: string });
    const text = asText(field, typeof raw === "object" && raw !== null && !("id" in raw) ? undefined : raw);
    if (text !== undefined) values.push(text);
  } else if ("page" in value) {
    fixed = true;
    values.push(...propList(read(value as { page: string })).map((each) => asText(field, each)).filter((each): each is string => each !== undefined));
  } else if ("url" in value) {
    fixed = false;
    const text = read(value as { url: string });
    if (typeof text === "string" && text !== "") values.push(text);
  } else {
    fixed = false;
    let items = propList(read({ prop: value.prop as string }), value.key as string | undefined).map((each) => String(each)).filter((each) => each !== "");
    const only = value.only as readonly string[] | undefined;
    if (only) items = items.filter((each) => only.includes(each));
    values.push(...items);
  }
  return { values, fixed };
}

/**
 * The tags of every list on a page: its blocks' query props, and its own queries. A list that may be stale has none;
 * the smallest such tolerance on the page comes back with them (FRESH-2).
 */
export function listTags(config: Config, blocks: readonly Block[], context: { url: Readonly<Record<string, string>>; page: Readonly<Record<string, unknown>> }, pageType?: string): { tags: string[]; tolerance?: number } {
  const tags = new Set<string>();
  let tolerance: number | undefined;
  const add = (list: ListSite, read: () => string[]) => {
    if (list.tolerance === undefined) for (const tag of read()) tags.add(tag);
    else tolerance = tighter(tolerance, list.tolerance);
  };
  const bySite = new Map(listSites(config).map((list) => [`${list.site.component}.${list.site.prop}`, list]));
  for (const block of walkBlocks(blocks)) {
    const def = config.components.get(block.type);
    for (const prop of Object.keys(def?.props ?? {})) {
      const list = bySite.get(`${block.type}.${prop}`);
      if (list) add(list, () => readTags(config, list, (source) => ("prop" in source ? block.props[source.prop] : "url" in source ? context.url[source.url] : context.page[source.page]), def!.props));
    }
  }
  if (pageType) {
    const component = pageComponent(pageType);
    for (const list of listSites(config)) {
      if (list.site.component === component) add(list, () => readTags(config, list, (source) => ("page" in source ? context.page[source.page] : "url" in source ? context.url[source.url] : undefined), {}));
    }
  }
  return { tags: [...tags], ...(tolerance === undefined ? {} : { tolerance }) };
}

/** The smaller of two tolerances, either of which may be missing. */
export const tighter = (a: number | undefined, b: number | undefined) => (a === undefined ? b : b === undefined ? a : Math.min(a, b));

/** An entry's values of a list's key, from its data, as the statement compares them. */
function ownKeys(config: Config, list: ListSite, id: string, type: string, data: Record<string, unknown> | null): string[] {
  if (!data) return [];
  return list.key!.tests.flatMap((key) => {
    if (key.field === "id") return [id];
    const field = keyField(config, key, type);
    let value = data[key.field];
    // A text field left empty is its default in a list of values, as the statement reads it.
    if ((value === null || value === undefined) && key.list && field && !isRef(field) && columnType(field) === "text") value = field.options.default;
    const values = (Array.isArray(value) ? value : [value]).map((each) => asText(field, each)).filter((each): each is string => each !== undefined);
    return key.field === "path" ? values.map(asPath) : values;
  });
}

/** The SQL for the values a test compares of some entries of a type (`$1`, their ids), as published. */
function keySql(config: Config, key: Test, type: string, ids: string): string {
  const field = keyField(config, key, type);
  const table = quote(tableName(type));
  if (key.field === "id") return `select x.id as v from unnest(${ids}) x(id)`;
  if (field && isRef(field) && field.kind === "refs") return `select r.target_id as v from ${REFS} r where r.source_id = any(${ids}) and r.stage = 'published' and r.path = ${literal(key.field)}`;
  const column = `t.${quote(columnName(key.field))}`;
  const where = `from ${table} t where t.entry_id = any(${ids}) and t.stage = 'published'`;
  if (field && !isRef(field) && columnType(field) === "jsonb") return `select jsonb_array_elements_text(case jsonb_typeof(${column}) when 'array' then ${column} else '[]'::jsonb end) as v ${where}`;
  const fallback = key.list && field && !isRef(field) && columnType(field) === "text" && typeof field.options.default === "string" ? field.options.default : undefined;
  return `select ${fallback === undefined ? `${column}::text` : `coalesce(${column}::text, ${literal(fallback)})`} as v ${where}`;
}

/** The values of a list's key for some of its entries: theirs, or those of what they reference, for a key `via` references. */
async function memberKeys(config: Config, db: Pick<Queryable, "query">, list: ListSite, ids: readonly string[]): Promise<string[]> {
  if (ids.length === 0) return [];
  const { via, tests } = list.key!;
  const out: string[] = [];
  for (const key of tests) {
    let sql: string;
    if (via) {
      const sites = via.components.map((component) => `left(r.site, ${component.length + 2}) = ${literal(`@${component}.`)}`);
      const referenced = `array(select r.target_id from ${REFS} r where r.source_id = any($1::text[]) and r.stage = 'published'${sites.length > 0 ? ` and (${sites.join(" or ")})` : ""})`;
      sql = keySql(config, key, via.type, referenced);
    } else sql = list.site.query.targets.map((type) => keySql(config, key, type, "$1::text[]")).join(" union ");
    const { rows } = await db.query<{ v: string | null }>(`select distinct v from (${sql}) k where v is not null and v <> ''`, [[...ids]]);
    out.push(...rows.map((row) => (key.field === "path" ? asPath(row.v!) : row.v!)));
  }
  return out;
}

/** The entries of some types that reach these entries through references, at most `depth` away, as published. */
async function reaching(db: Pick<Queryable, "query">, ids: readonly string[], types: readonly string[], depth: number): Promise<string[]> {
  const { rows } = await db.query<{ id: string }>(
    `with recursive up(id, depth) as (
       select x, 0 from unnest($1::text[]) x
       union
       select r.source_id, up.depth + 1 from ${REFS} r join up on r.target_id = up.id where r.stage = 'published' and up.depth < $2
     )
     select distinct up.id from up join ${ENTRIES} e on e.id = up.id where up.depth > 0 and e.type = any($3::text[])`,
    [[...ids], depth, [...types]],
  );
  return rows.map((row) => row.id);
}

/** For a list keyed through what its entries reference: the keys of each entry before a change, read before it is made. */
export async function keysBefore(config: Config, db: Pick<Queryable, "query">, entries: readonly { id: string; type: string }[]): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>();
  for (const list of listSites(config)) {
    if (!list.key?.via || list.tolerance !== undefined) continue;
    for (const { id, type } of entries) if (list.targets.has(type)) out.set(`${list.tag} ${id}`, await memberKeys(config, db, list, [id]));
  }
  return out;
}

const touches = (read: Read, changed: Set<string> | "all") => changed === "all" || read.always || [...read.fields].some((field) => changed.has(field));

/**
 * The list tags a set of changes purges (DEPS-2). The lists a change can be in are found from the config; reaching an
 * entry through references, the lists' keys are read from what refers to it, never by reading pages.
 */
export async function changedListTags(config: Config, db: Pick<Db, "query">, changes: readonly EntryChange[], before: ReadonlyMap<string, string[]> = new Map()): Promise<string[]> {
  const tags = new Set<string>();
  for (const change of changes) {
    const changed = changedFields(change);
    for (const list of listSites(config)) {
      // A list that may be stale purges nothing (FRESH-2).
      if (list.tolerance !== undefined) continue;
      const target = list.targets.get(change.type);
      if (target && touches(target, changed)) {
        tags.add(list.tag);
        if (list.key?.via) {
          const keys = [...(before.get(`${list.tag} ${change.id}`) ?? []), ...(change.after ? await memberKeys(config, db, list, [change.id]) : [])];
          for (const key of keys) tags.add(keyTag(list, key));
        } else if (list.key) for (const key of [...ownKeys(config, list, change.id, change.type, change.before), ...ownKeys(config, list, change.id, change.type, change.after)]) tags.add(keyTag(list, key));
      }
      const reach = list.reached.get(change.type);
      if (reach && touches(reach, changed)) {
        tags.add(list.tag);
        if (!list.key) continue;
        if (list.key.via?.type === change.type) for (const key of [...ownKeys(config, list, change.id, change.type, change.before), ...ownKeys(config, list, change.id, change.type, change.after)]) tags.add(keyTag(list, key));
        const members = await reaching(db, [change.id], list.site.query.targets, reach.depth);
        for (const key of await memberKeys(config, db, list, members)) tags.add(keyTag(list, key));
      }
    }
  }
  return [...tags];
}
