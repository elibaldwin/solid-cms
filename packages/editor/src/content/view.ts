import { decodeFilter, encodeFilter, emptyFilter, type Filter, type ListColumn } from "@cms/core";

/** What a list shows (URL-1): the filter, the words searched for, the sort, the page, its size, and columns a saved search named. */
export interface ListView {
  search: string;
  sort?: { field: string; direction: "asc" | "desc" };
  page: number;
  /** Rows a page, when chosen: 25, 50, 100 or 200 (TABLE-3). */
  size?: number;
  filter: Filter;
  columns?: string[];
}

/** The page sizes a list offers (TABLE-3). */
export const PAGE_SIZES = [25, 50, 100, 200];

export const defaultView = (): ListView => ({ search: "", page: 1, filter: emptyFilter() });

/**
 * A view from the address: `q` the words, `f` each condition, `match=any` when any may hold, `sort=price` or
 * `sort=price.desc`, `page`, `size` and `cols`. What can't be read, a field since removed say, is left out and named (URL-3).
 */
export function readView(query: string, columns: readonly ListColumn[], sortable: (field: string) => boolean): { view: ListView; dropped: string[] } {
  const params = new URLSearchParams(query);
  const { filter, dropped } = decodeFilter(columns, params.getAll("f"), params.get("match"));
  const view: ListView = { search: params.get("q") ?? "", page: Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1), filter };
  const size = Number(params.get("size"));
  if (PAGE_SIZES.includes(size)) view.size = size;
  const sort = params.get("sort");
  if (sort) {
    const [field = "", direction] = sort.split(".");
    if (sortable(field)) view.sort = { field, direction: direction === "desc" ? "desc" : "asc" };
    else dropped.push(`sorted by ${field}`);
  }
  const shown = params.get("cols");
  if (shown) view.columns = shown.split(",").filter(Boolean);
  return { view, dropped };
}

/** The address's query for a view, "" for the plain list. The size is left out when it is the list's default. */
export function writeView(view: ListView, defaultSize?: number): string {
  const params = new URLSearchParams();
  if (view.search) params.set("q", view.search);
  const { f, match } = encodeFilter(view.filter);
  for (const each of f) params.append("f", each);
  if (match && f.length > 0) params.set("match", match);
  if (view.sort) params.set("sort", view.sort.direction === "desc" ? `${view.sort.field}.desc` : view.sort.field);
  if (view.page > 1) params.set("page", String(view.page));
  if (view.size && view.size !== defaultSize) params.set("size", String(view.size));
  if (view.columns?.length) params.set("cols", view.columns.join(","));
  const text = params.toString();
  return text ? `?${text}` : "";
}

/** The view each list was last left at, so a way back to it returns to that view (URL-4). */
const lastViews = new Map<string, string>();
let lastList: string | undefined;
export const rememberView = (key: string, query: string) => {
  lastList = key;
  lastViews.set(key, query);
};
/** The list last shown: a type's, or "" for every page's (ABOUT-3). */
export const lastListShown = () => lastList;
export const rememberedView = (key: string) => lastViews.get(key) ?? "";
/** The address of a list as it was last left: every page's without a type. */
export const listHref = (basePath: string, type?: string) => `${basePath}${type ? `/content/${type}` : ""}${lastViews.get(type ?? "") ?? ""}`;
