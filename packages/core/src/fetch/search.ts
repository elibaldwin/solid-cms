import { modelOf, quote, SEARCH_COLUMN, tableName, type Column, type TableModel } from "../storage/names";
import type { FieldMap } from "../schema/fields";

/** The language full-text search stems words in. */
const LANGUAGE = "'english'";

/**
 * The SQL that turns a row's text columns into one weighted text-search document: titles first, then other text,
 * then the words of rich text. The table's generated search column is built from it.
 */
export function searchExpression(columns: readonly Column[]): string | null {
  const parts = columns.flatMap((column) => {
    if (!column.search) return [];
    const value = column.search === "C" ? `jsonb_path_query_array(${quote(column.name)}, 'strict $.**.text')::text` : quote(column.name);
    return [`setweight(to_tsvector(${LANGUAGE}, coalesce(${value}, '')), '${column.search}')`];
  });
  return parts.length > 0 ? parts.join(" || ") : null;
}

/**
 * The statements that keep each content table's search column right across a migration. A generated column
 * depends on the columns it reads, so where its expression changes it is dropped before anything else (renames,
 * dropped fields) and added after everything else (new fields).
 */
export function searchStatements(
  before: readonly TableModel[],
  beforeSystem: number,
  after: readonly TableModel[],
  afterSystem: number,
  renames: { types: Readonly<Record<string, string>>; fields: Readonly<Record<string, Readonly<Record<string, string>>>> },
): { first: string[]; last: string[] } {
  const renamedFrom = renames.types;
  // Postgres follows a renamed column into a generated column's expression, so a rename alone changes nothing.
  const was = new Map(
    beforeSystem >= 5
      ? before.map((model) => {
          const type = Object.entries(renamedFrom).find(([, old]) => old === model.type)?.[0] ?? model.type;
          const fieldRenames = Object.fromEntries(Object.entries(renames.fields[type] ?? {}).map(([now, old]) => [old, now]));
          const columns = model.columns.map((column) => (fieldRenames[column.field] ? { ...column, field: fieldRenames[column.field]!, name: fieldRenames[column.field]!.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`) } : column));
          return [model.type, searchExpression(columns)];
        })
      : [],
  );
  const first: string[] = [];
  const last: string[] = [];
  for (const model of after) {
    const old = renamedFrom[model.type] ?? model.type;
    const previous = was.get(old) ?? null;
    const next = afterSystem >= 5 ? searchExpression(model.columns) : null;
    if (previous === next) continue;
    if (previous !== null) first.push(`ALTER TABLE ${quote(tableName(old))} DROP COLUMN IF EXISTS ${quote(SEARCH_COLUMN)}`);
    if (next !== null) {
      last.push(`ALTER TABLE ${quote(model.table)} ADD COLUMN ${quote(SEARCH_COLUMN)} tsvector GENERATED ALWAYS AS (${next}) STORED`);
      last.push(`CREATE INDEX ${quote(`${model.table}_${SEARCH_COLUMN}_idx`)} ON ${quote(model.table)} USING gin (${quote(SEARCH_COLUMN)})`);
    }
  }
  return { first, last };
}

/** Whether a table has a search column. */
export const isSearchable = (model: TableModel) => searchExpression(model.columns) !== null;

/** A row's search document: its stored, indexed search column. Null when the type has nothing to search. */
export function searchDocument(fields: FieldMap, alias: string): string | null {
  return isSearchable(modelOf({ name: "_", fields })) ? `${alias}.${quote(SEARCH_COLUMN)}` : null;
}

/** What a reader typed, as a query: words, "quoted phrases", or and -not, as a web search box takes them. */
export const searchQuery = (value: string) => `websearch_to_tsquery(${LANGUAGE}, ${value})`;
