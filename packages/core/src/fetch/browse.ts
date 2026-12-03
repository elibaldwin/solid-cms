import type { CmsConfig } from "../schema/config";
import { canSort, checkFilter, CREATED_COLUMN, HAS_ALT_COLUMN, IN_USE_COLUMN, isFilterGroup, KIND_COLUMN, listColumns, PAGE_TYPE_COLUMN, PUBLISHED_COLUMN, STATUS_COLUMN, UPDATED_COLUMN, USES_COLUMN, type Filter, type FilterCondition, type ListColumn } from "../schema/filter";
import { ASSET_TYPE } from "../schema/fields";
import { ENTRIES, REFS, columnName, literal, quote, tableName } from "../schema/names";
import type { Db } from "../db/types";
import { likeWord, searchWords } from "../schema/words";
import { labelField } from "../schema/summary";

/** What the editor's lists ask for (FILTER-3): one page of entries of one type, or of every page type, as the server filters, counts, sorts and pages them. */
export interface BrowseOptions {
  types: readonly string[];
  /** The list of every page: the page's type is a column, and its tree an order. */
  pages?: boolean;
  filter?: Filter;
  /** Conditions the list always holds to, besides the person's filter: the folder an asset picker is held to, say. */
  also?: Filter;
  /** Words looked for in `searchFields`, or in each type's text fields. */
  search?: string;
  searchFields?: readonly string[];
  /** RANK-2: the search's best matches first, then the sort within each: for a sort nobody chose. */
  rank?: boolean;
  /** A column, or "tree": by address, a page right before those under it. Unsorted lists go by id. */
  sort?: { column: string; direction: "asc" | "desc" } | { column: "tree"; direction?: "asc" | "desc" };
  /** Fields read for each row. */
  select?: readonly string[];
  exclude?: readonly string[];
  /** Only these entries: a page of what an access rule lets someone read. */
  only?: readonly string[];
  limit: number;
  offset: number;
}

export interface BrowseRow {
  id: string;
  type: string;
  published: boolean;
  /** Has saved changes that aren't published. */
  draft: boolean;
  updatedAt: string;
  publishedAt?: string;
  values: Record<string, unknown>;
  /** For the tree order: how many listed pages this one sits under. */
  depth?: number;
}

export interface Browser {
  browse(options: BrowseOptions): Promise<{ rows: BrowseRow[]; total: number; dropped: string[] }>;
}

type Config = Pick<CmsConfig, "types">;
const likeText = (text: string) => text.replace(/[\\%_]/g, (character) => `\\${character}`);

/** Compiles a list's query: the rows of one page of it, and how many there are in all. */
export function planBrowse(config: Config, options: BrowseOptions): { sql: string; params: unknown[]; countSql: string; countParams: unknown[]; dropped: string[]; reads: (type: string) => string } {
  const columns = listColumns(config, options.types, { pages: options.pages ?? false });
  const byName = new Map(columns.map((column) => [column.name, column]));
  const { filter, dropped } = checkFilter(columns, options.filter ?? { match: "all", items: [] });
  const also = checkFilter(columns, options.also ?? { match: "all", items: [] }).filter;
  let params: unknown[] = [];
  const param = (value: unknown, cast = "") => {
    params.push(value);
    return `$${params.length}${cast}`;
  };

  // The entries table is joined only for a condition or an order on what every entry has.
  const entryColumns = new Set([STATUS_COLUMN, UPDATED_COLUMN, PUBLISHED_COLUMN, CREATED_COLUMN]);
  const usesEntry = (given: Filter): boolean => given.items.some((item) => (isFilterGroup(item) ? usesEntry(item) : entryColumns.has(item.column)));
  const joinEntries = usesEntry(filter) || usesEntry(also) || entryColumns.has(options.sort?.column ?? "");
  // A sort the server can't do is left out and named, as a condition is (SMALL-4).
  const sortColumn = options.sort ? byName.get(options.sort.column) : undefined;
  const sorted =
    options.sort !== undefined &&
    (options.sort.column === "tree" || (sortColumn ? canSort(sortColumn) : options.types.length === 1 && config.types.get(options.types[0]!)?.fields[options.sort.column] !== undefined));
  if (options.sort && !sorted) dropped.push(`sorted by ${options.sort.column}`);
  const branch = (type: string, withRow: boolean): string => {
    const def = config.types.get(type)!;
    const published = "e.published_at is not null";
    const field = (name: string) => `t.${quote(columnName(name))}`;
    const expression = (column: ListColumn) =>
      column.name === UPDATED_COLUMN ? "e.updated_at" : column.name === PUBLISHED_COLUMN ? "e.published_at" : column.name === CREATED_COLUMN ? "e.created_at" : field(column.name);
    const test = (condition: FilterCondition): string => {
      const column = byName.get(condition.column)!;
      const { op, value, to } = condition;
      if (column.name === PAGE_TYPE_COLUMN) return (value as readonly string[]).includes(type) ? "true" : "false";
      if (column.name === STATUS_COLUMN)
        return `(${(value as readonly string[])
          .map((status) => (status === "draft" ? `not (${published})` : status === "published" ? `(${published} and t.stage = 'published')` : `(${published} and t.stage = 'draft')`))
          .join(" or ")})`;
      if (column.name === KIND_COLUMN) {
        const mime = field("mime");
        const kinds: Record<string, string> = {
          image: `${mime} like 'image/%'`,
          video: `${mime} like 'video/%'`,
          audio: `${mime} like 'audio/%'`,
          document: `(${mime} like 'text/%' or ${mime} like 'application/%')`,
          other: `not coalesce(${mime} similar to '(image|video|audio|text|application)/%', false)`,
        };
        return `(${(value as readonly string[]).map((kind) => kinds[kind] ?? "false").join(" or ")})`;
      }
      if (column.name === IN_USE_COLUMN) {
        const used = `exists (select 1 from ${REFS} r where r.target_id = t.entry_id and r.source_id <> t.entry_id)`;
        return value === true ? used : `not ${used}`;
      }
      if (column.name === HAS_ALT_COLUMN) {
        const alt = field("alt");
        return value === true ? `(${alt} is not null and ${alt} <> '')` : `(${alt} is null or ${alt} = '')`;
      }
      if (column.kind === "relation") {
        const chosen = param(value, "::text[]");
        if (column.name === USES_COLUMN) return `exists (select 1 from ${REFS} r where r.source_id = t.entry_id and r.target_id = any(${chosen}) and r.target_id <> t.entry_id)`;
        return `exists (select 1 from ${REFS} r where r.target_id = t.entry_id and r.source_id = any(${chosen}) and r.source_id <> t.entry_id)`;
      }
      const target = expression(column);
      if (column.store === "refs") {
        const links = (more: string) => `exists (select 1 from ${REFS} r where r.source_id = t.entry_id and r.stage = t.stage and r.path = ${literal(column.name)}${more})`;
        return op === "empty" ? `not ${links("")}` : links(` and r.target_id = any(${param(value, "::text[]")})`);
      }
      if (column.kind === "text") {
        if (op === "empty") return `(${target} is null or ${target} = '')`;
        if (op === "is") return `${target} = ${param(value)}`;
        return `${target} ilike ${param(op === "contains" ? `%${likeText(String(value))}%` : `${likeText(String(value))}%`)}`;
      }
      if (column.kind === "boolean") return value === true ? `${target} = true` : `${target} is not true`;
      if (column.kind === "choice") return column.store === "list" ? `coalesce(${target}, '[]'::jsonb) ?| ${param(value, "::text[]")}` : `${target}::text = any(${param(value, "::text[]")})`;
      if (column.kind === "reference") return op === "empty" ? `${target} is null` : `${target} = any(${param(value, "::text[]")})`;
      if (op === "empty") return `${target} is null`;
      if (column.kind === "number") {
        const number = (given: unknown) => param(given, "::float8");
        if (op === "between") return `${target} between ${number(value)} and ${number(to)}`;
        return `${target} ${op === "before" ? "<" : op === "after" ? ">" : "="} ${number(value)}`;
      }
      // A date. A time is compared by its day: "is" is any time that day, "after" from the next one.
      const day = (given: unknown) => param(given, "::date");
      if (column.store === "date") {
        if (op === "between") return `${target} between ${day(value)} and ${day(to)}`;
        return `${target} ${op === "before" ? "<" : op === "after" ? ">" : "="} ${day(value)}`;
      }
      if (op === "is") return `(${target} >= ${day(value)} and ${target} < ${day(value)} + 1)`;
      if (op === "before") return `${target} < ${day(value)}`;
      if (op === "after") return `${target} >= ${day(value)} + 1`;
      return `(${target} >= ${day(value)} and ${target} < ${day(to)} + 1)`;
    };
    const group = (given: Filter): string => {
      if (given.items.length === 0) return "true";
      return `(${given.items.map((item) => (isFilterGroup(item) ? group(item) : test(item))).join(given.match === "any" ? " or " : " and ")})`;
    };
    const words = searchWords(options.search);
    const searched = (options.searchFields ?? Object.entries(def.fields).filter(([, each]) => each.kind === "text").map(([name]) => name)).filter((name) => def.fields[name]?.kind === "text");
    const anywhere = (word: string) => {
      const pattern = param(likeWord(word));
      return `(${searched.map((name) => `${field(name)} ilike ${pattern}`).join(" or ")})`;
    };
    const search = words.length === 0 ? "true" : searched.length === 0 ? "false" : `(${words.map(anywhere).join(" and ")})`;
    const exclude = [
      options.exclude?.length ? `not (t.entry_id = any(${param(options.exclude, "::text[]")}))` : "true",
      options.only ? `t.entry_id = any(${param(options.only, "::text[]")})` : "true",
    ].join(" and ");
    const table = quote(tableName(type));
    const where = `(t.stage = 'draft' or not exists (select 1 from ${table} o where o.entry_id = t.entry_id and o.stage = 'draft')) and ${group(filter)} and ${group(also)} and ${search} and ${exclude}`;
    const from = `${table} t${joinEntries ? ` join ${ENTRIES} e on e.id = t.entry_id` : ""}`;
    if (!withRow) return `select 1 from ${from} where ${where}`;
    const sort = sorted ? options.sort : undefined;
    const key =
      !sort
        ? "null::text"
        : sort.column === "tree"
          ? `string_to_array(${field("path")}, '/')`
          : sort.column === PAGE_TYPE_COLUMN
            ? `${literal(type)}::text`
            : sort.column === STATUS_COLUMN
              ? `(case when not (${published}) then 0 when t.stage = 'draft' then 2 else 1 end)`
              : sort.column === "filename" && type === ASSET_TYPE
                ? // An asset is called by its file name, or else its alt text, or its address, and sorted by what it's called.
                  `coalesce(nullif(${field("filename")}, ''), nullif(${field("alt")}, ''), ${field("url")})`
              : sort.column === UPDATED_COLUMN
                ? "e.updated_at"
                : sort.column === CREATED_COLUMN
                  ? "e.created_at"
                : sort.column === PUBLISHED_COLUMN
                  ? "e.published_at"
                  : field(sort.column);
    // RANK-2, RANK-3: a search lists the best matches first, as the palette does (RANK-1).
    const typed = (options.search ?? "").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    const named = type === ASSET_TYPE ? ["filename", "alt"] : [labelField(def)].filter((name): name is string => name !== undefined);
    const scoreOf = (name: string) => {
      const norm = `btrim(regexp_replace(lower(coalesce(${field(name)}, '')), '[^[:alnum:]]+', ' ', 'g'))`;
      const bare = `regexp_replace(${norm}, '^(the|a|an) ', '')`;
      const phrase = param(typed.join(" "));
      const starts = typed.map((word) => `(' ' || ${norm}) like ${param(`% ${word}%`)}`).join(" and ");
      const within = typed.map((word) => `${norm} like ${param(`%${word}%`)}`).join(" and ");
      return `case when ${bare} = ${phrase} or ${norm} = ${phrase} then 0 when starts_with(${bare}, ${phrase}) or starts_with(${norm}, ${phrase}) then 1 when ${starts} then 2 when ${within} then 3 else 4 end`;
    };
    const rank = !options.rank || typed.length === 0 || named.length === 0 ? "0" : named.length === 1 ? scoreOf(named[0]!) : `least(${named.map(scoreOf).join(", ")})`;
    // Ordered and paged by id alone: a row's values are read for the page of rows only.
    return `select t.entry_id as id, ${literal(type)}::text as type, t.stage, ${rank} as rank, ${key} as sort_key from ${from} where ${where}`;
  };
  /** A page of one type's rows, as the list shows them: `$1` their ids, `$2` the stage each was listed in. */
  const reads = (type: string) => {
    const def = config.types.get(type)!;
    const selected = (options.select ?? []).filter((name) => def.fields[name]);
    const values = `jsonb_build_object(${selected.map((name) => `${literal(name)}, t.${quote(columnName(name))}`).join(", ")})`;
    return `select t.entry_id as id, e.published_at is not null as published, t.stage = 'draft' as draft, e.updated_at, e.published_at, ${values} as values from ${quote(tableName(type))} t join ${ENTRIES} e on e.id = t.entry_id join unnest($1::text[], $2::text[]) as l(id, stage) on l.id = t.entry_id and l.stage = t.stage`;
  };

  const direction = options.sort?.direction === "desc" ? "desc" : "asc";
  // Each statement has parameters of its own.
  const union = (withRow: boolean) => {
    params = [];
    return { sql: options.types.map((type) => branch(type, withRow)).join(" union all "), params };
  };
  const rows = union(true);
  const counted = union(false);
  const sql = `select * from (${rows.sql}) u order by u.rank asc, u.sort_key ${direction} nulls last, u.id asc limit ${Math.max(0, Math.floor(options.limit))} offset ${Math.max(0, Math.floor(options.offset))}`;
  return { sql, params: rows.params, countSql: `select count(*)::int as count from (${counted.sql}) u`, countParams: counted.params, dropped, reads };
}

const iso = (value: unknown) => (value instanceof Date ? value.toISOString() : typeof value === "string" ? new Date(value).toISOString() : undefined);

/** The addresses above a page's, nearest last: "/a/b/c" has "/a" and "/a/b". */
export const parentPaths = (path: string): string[] => {
  const parts = path.split("/").filter(Boolean);
  return parts.slice(0, -1).map((_, index) => `/${parts.slice(0, index + 1).join("/")}`);
};

export function createBrowser(config: Pick<CmsConfig, "types" | "pages">, db: Db): Browser {
  return {
    async browse(options) {
      if (options.types.length === 0) return { rows: [], total: 0, dropped: [] };
      for (const type of options.types) if (!config.types.has(type)) throw new Error(`Unknown type "${type}".`);
      const { sql, params, countSql, countParams, dropped, reads } = planBrowse(config, options);
      const [found, counted] = await Promise.all([db.query<{ id: string; type: string; stage: string }>(sql, params), db.query<{ count: number }>(countSql, countParams)]);
      const read = new Map<string, { published: boolean; draft: boolean; updated_at: unknown; published_at: unknown; values: Record<string, unknown> }>();
      await Promise.all(
        [...new Set(found.rows.map((row) => row.type))].map(async (type) => {
          const listed = found.rows.filter((row) => row.type === type);
          const { rows } = await db.query<{ id: string; published: boolean; draft: boolean; updated_at: unknown; published_at: unknown; values: Record<string, unknown> }>(reads(type), [listed.map((row) => row.id), listed.map((row) => row.stage)]);
          for (const row of rows) read.set(row.id, row);
        }),
      );
      const rows: BrowseRow[] = found.rows.flatMap((row) => {
        const got = read.get(row.id);
        if (!got) return [];
        return [{ id: row.id, type: row.type, published: got.published, draft: got.draft, updatedAt: iso(got.updated_at) ?? "", ...(iso(got.published_at) ? { publishedAt: iso(got.published_at)! } : {}), values: got.values }];
      });
      // In the tree order a page is set in under each page above it: those are looked up for this page of rows alone.
      if (options.sort?.column === "tree" && config.pages) {
        const wanted = [...new Set(rows.flatMap((row) => parentPaths(String(row.values.path ?? ""))))];
        const pageTypes = options.types.filter((type) => config.pages?.has(type) && config.types.get(type)?.fields.path);
        const existing = new Set<string>();
        if (wanted.length > 0 && pageTypes.length > 0) {
          const { rows: paths } = await db.query<{ path: string }>(pageTypes.map((type) => `select path from ${quote(tableName(type))} where path = any($1::text[])`).join(" union "), [wanted]);
          for (const each of paths) existing.add(each.path);
        }
        for (const row of rows) row.depth = parentPaths(String(row.values.path ?? "")).filter((path) => existing.has(path)).length;
      }
      return { rows, total: counted.rows[0]?.count ?? 0, dropped };
    },
  };
}
