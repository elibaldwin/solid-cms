import { quote, searchable, SEARCH_COLUMN } from "../schema/names";
import type { FieldMap } from "../schema/fields";
import { LANGUAGE } from "../migrate/search";

/** A row's search document: its stored, indexed search column. Null when the type has nothing to search. */
export function searchDocument(fields: FieldMap, alias: string): string | null {
  return searchable(fields) ? `${alias}.${quote(SEARCH_COLUMN)}` : null;
}

/** What a reader typed, as a query: words, "quoted phrases", or and -not, as a web search box takes them. */
export const searchQuery = (value: string) => `websearch_to_tsquery(${LANGUAGE}, ${value})`;
