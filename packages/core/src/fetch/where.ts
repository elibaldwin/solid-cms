import type { QueryList_, QueryValue } from "../schema/fields";
import { isRef } from "../schema/fields";
import { isSource, type Cond, type Step } from "../schema/where";
import { REFS, columnName, columnType, literal, quote, tableName, type ColumnType, type Stage } from "../schema/names";

/** What compiling one statement shares: fresh table aliases, so no two subqueries clash (ONE-5). */
export interface Compile {
  alias(): string;
  /** Write each projected entry's view into it (DEPS-1): set for what a page reads through references. */
  views?: boolean;
}

export function compileContext(): Compile {
  let next = 0;
  return { alias: () => `t${next++}` };
}

/** How the compiler writes values: as parameters (`cms.find`), or read from props, the URL and the page (query props). */
export interface ValueSql {
  /** A value: `sql` typed for a column of `type`, `text` as text. One that isn't `fixed` and comes out null doesn't filter. */
  value(value: QueryValue, type: ColumnType): { sql: string; text: string; fixed: boolean };
  /** A list: `sql` an array, compared with the column as text when `asText`. */
  list(value: QueryList_, type: ColumnType): { sql: string; fixed: boolean; asText: boolean };
  /** A value that isn't given matches nothing, instead of not filtering. */
  strict?: boolean;
}

/** A row's stage condition, for a type's table under `alias`: published, or the draft with the published row as fallback. */
export function stageSql(cx: Compile, typeName: string, alias: string, stage: Stage): string {
  if (stage === "published") return `${alias}.stage = 'published'`;
  const other = cx.alias();
  return `(${alias}.stage = 'draft' or not exists (select 1 from ${quote(tableName(typeName))} ${other} where ${other}.entry_id = ${alias}.entry_id and ${other}.stage = 'draft'))`;
}

const COMPARE: Record<string, string> = { eq: "=", ne: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=" };
const column = (alias: string, field: string) => (field === "id" ? `${alias}.entry_id` : `${alias}.${quote(columnName(field))}`);

/** Compiles a parsed where on a type's rows under `alias` (ONE-1): one compiler for `cms.find` and query props. */
export function compileCond(cx: Compile, cond: Cond, alias: string, stage: Stage, values: ValueSql): string {
  if (cond.kind === "all") return cond.items.length === 0 ? "true" : cond.items.map((item) => compileCond(cx, item, alias, stage, values)).join(" and ");
  if (cond.kind === "any") {
    // A branch none of whose values is given adds no matches, and the $or doesn't filter only when no branch has one.
    const branches = cond.items.map((item) => {
      const given: string[] = [];
      const recording: ValueSql = {
        ...values,
        value: (value, type) => {
          const out = values.value(value, type);
          if (!out.fixed) given.push(`${out.sql} is not null`);
          return out;
        },
        list: (value, type) => {
          const out = values.list(value, type);
          if (!out.fixed) given.push(`${out.sql} is not null`);
          return out;
        },
      };
      const sql = compileCond(cx, item, alias, stage, recording);
      return { sql, given: given.length > 0 ? `(${given.join(" or ")})` : undefined };
    });
    const any = branches.map((branch) => (branch.given ? `(${branch.given} and (${branch.sql}))` : `(${branch.sql})`)).join(" or ");
    const none = branches.every((branch) => branch.given) ? ` or (${branches.map((branch) => `not ${branch.given}`).join(" and ")})` : "";
    return `(${any}${none})`;
  }
  if (cond.kind === "references") {
    // Entries that reference an entry matching the conditions: a join on the reference index, not a scan.
    const link = cx.alias();
    const other = cx.alias();
    const sites = cond.components.map((component) => `left(${link}.site, ${component.length + 2}) = ${literal(`@${component}.`)}`);
    return `exists (select 1 from ${REFS} ${link} join ${quote(tableName(cond.type))} ${other} on ${other}.entry_id = ${link}.target_id where ${link}.source_id = ${alias}.entry_id and ${link}.stage = ${alias}.stage${sites.length > 0 ? ` and (${sites.join(" or ")})` : ""} and ${stageSql(cx, cond.type, other, stage)} and ${compileCond(cx, cond.where, other, stage, values)})`;
  }
  return through(cx, cond.path, alias, stage, (at) => test(cx, cond, at, values));
}

/** A test on the entry at the end of a path of references, each step an `exists` on the next entry. */
function through(cx: Compile, path: readonly Step[], alias: string, stage: Stage, inner: (alias: string) => string): string {
  const [step, ...rest] = path;
  if (!step) return inner(alias);
  const other = cx.alias();
  const next = through(cx, rest, other, stage, inner);
  // The referenced entries that match, found once: the row's own column is then compared, which its index can serve.
  if (step.via === "ref") return `${column(alias, step.field)} = any(array(select ${other}.entry_id from ${quote(tableName(step.to))} ${other} where ${stageSql(cx, step.to, other, stage)} and ${next}))`;
  const link = cx.alias();
  return `exists (select 1 from ${REFS} ${link} join ${quote(tableName(step.to))} ${other} on ${other}.entry_id = ${link}.target_id where ${link}.source_id = ${alias}.entry_id and ${link}.stage = ${alias}.stage and ${link}.path = ${literal(step.field)} and ${stageSql(cx, step.to, other, stage)} and ${next})`;
}

function test(cx: Compile, cond: Extract<Cond, { kind: "test" }>, alias: string, values: ValueSql): string {
  const field = cond.on;
  const type: ColumnType = field && !isRef(field) ? columnType(field) : "text";
  const target = column(alias, cond.field);
  const isRefs = field !== undefined && isRef(field) && field.kind !== "ref";
  const links = (where: string) => {
    const link = cx.alias();
    return { link, from: `${REFS} ${link} where ${link}.source_id = ${alias}.entry_id and ${link}.stage = ${alias}.stage and ${link}.path = ${literal(cond.field)} and ${where.replaceAll("$link", link)}` };
  };
  if (cond.op === "in" || cond.op === "hasAny" || cond.op === "hasAll") {
    const list = values.list(cond.value as QueryList_, type);
    let sql: string;
    if (isRefs) {
      const { link, from } = links(`$link.target_id = any(${list.sql})`);
      const matching = `(select count(distinct ${link}.target_id) from ${from})`;
      sql = cond.op === "hasAll" ? `${matching} = cardinality(array(select distinct unnest(${list.sql})))` : `${matching} > 0`;
    } else if (cond.op === "in" && cond.field === "path" && cond.path.length === 0) sql = `${target} = any(${asPaths(list.sql)})`;
    else if (cond.op === "in") {
      // A text field left empty is its default, as it reads everywhere else.
      const fallback = field?.options.default;
      const value = typeof fallback === "string" && type === "text" ? `coalesce(${target}, ${literal(fallback)})` : target;
      sql = list.asText ? `${value}::text = any(${list.sql})` : `${value} = any(${list.sql})`;
    }
    // A list given nothing matches nothing: said apart from the row, so the table isn't read at all (READ-2). The
    // index on the list (system 16) is on this same expression.
    else sql = `(${list.sql} is not null and coalesce(${target}, '[]'::jsonb) ${cond.op === "hasAll" ? "?&" : "?|"} ${list.sql})`;
    return list.fixed ? sql : given(values, list.sql, sql);
  }
  // A literal null is "is null", or "is not null" for ne.
  if (cond.value === null && (cond.op === "eq" || cond.op === "ne")) return `${target} is ${cond.op === "ne" ? "not " : ""}null`;
  const value = values.value(cond.value as QueryValue, type);
  let sql: string;
  if (cond.op === "has") sql = `exists (select 1 from ${links(`$link.target_id = ${value.text}`).from})`;
  else if (cond.op === "contains") sql = `${target} ilike '%' || ${value.text} || '%'`;
  else sql = `${target} ${COMPARE[cond.op]} ${value.sql}`;
  // A filter whose value isn't given (an unset prop, a URL without the parameter) doesn't filter.
  return value.fixed ? sql : given(values, value.sql, sql);
}

/**
 * Addresses compared with a page's path are read as paths: without the site's origin, a query or fragment, or a closing
 * slash, as links to pages are often written.
 */
const asPaths = (list: string) => `array(select regexp_replace(regexp_replace(regexp_replace(trim(p.v), '^https?://[^/]+', ''), '[?#].*$', ''), '(.)/+$', '\\1') from unnest(${list}) as p(v))`;

const given = (values: ValueSql, value: string, sql: string) => (values.strict ? `(${value} is not null and ${sql})` : `(${value} is null or ${sql})`);

/** Values as parameters of the statement: what `cms.find` writes. A value from a prop, the URL or the page has no place here. */
export function parameterValues(params: unknown[]): ValueSql {
  const param = (value: unknown, cast = "") => {
    params.push(value);
    return `$${params.length}${cast}`;
  };
  const refuse = () => {
    throw new Error("A value from a prop, the URL or the page is for query props: give the value itself.");
  };
  return {
    value(value, type) {
      if (isSource(value)) refuse();
      const cast = type === "date" ? "::date" : type === "timestamptz" ? "::timestamptz" : "";
      const sql = param(value, cast);
      return { sql, text: `${sql}::text`, fixed: true };
    },
    list(value, type) {
      if (!Array.isArray(value)) refuse();
      return { sql: param(value, type === "float8" ? "::float8[]" : type === "boolean" ? "::boolean[]" : "::text[]"), fixed: true, asText: false };
    },
  };
}
