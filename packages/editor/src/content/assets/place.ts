import { CREATED_COLUMN, emptyFilter, type Filter, type ListColumn } from "@cms/core";
import { readView, writeView } from "../view";

/** "Not in a folder", as a place in the tree. */
export const UNFILED = "$none";

/** Where the library is (ASSET-4): a folder, what is searched for and where, the filter, the order, the page and the layout. */
export interface AssetPlace {
  /** A folder's path, "" for every asset, or UNFILED. */
  folder: string;
  search: string;
  /** Searching every folder, not only the chosen one and those in it (ASSET-3). */
  everywhere: boolean;
  filter: Filter;
  sort?: { field: string; direction: "asc" | "desc" };
  page: number;
  /** Rows a page when chosen (TABLE-3); the grid makes it whole rows (TABLE-8). */
  size?: number;
  layout: "grid" | "list";
}

/** The library's page size until a person chooses. */
export const ASSET_PAGE_SIZE = 50;

export const defaultPlace = (folder = ""): AssetPlace => ({ folder, search: "", everywhere: false, filter: emptyFilter(), page: 1, layout: "grid" });

/** The orders the library offers, by file name unless one is chosen. */
export const SORTS = [
  { value: "filename", label: "Name", sort: undefined },
  { value: `${CREATED_COLUMN}.desc`, label: "Newest first", sort: { field: CREATED_COLUMN, direction: "desc" } },
  { value: CREATED_COLUMN, label: "Oldest first", sort: { field: CREATED_COLUMN, direction: "asc" } },
  { value: "size.desc", label: "Largest first", sort: { field: "size", direction: "desc" } },
  { value: "size", label: "Smallest first", sort: { field: "size", direction: "asc" } },
] as const;
const sortable = (field: string) => [CREATED_COLUMN, "size", "filename", "mime", "width", "folder"].includes(field);
export const sortValue = (place: AssetPlace) => (place.sort ? (place.sort.direction === "desc" ? `${place.sort.field}.desc` : place.sort.field) : "filename");

/** A place from the address: `folder`, `everywhere` and `layout` besides a list's own `q`, `f`, `sort` and `page`. */
export function readPlace(query: string, columns: readonly ListColumn[]): { place: AssetPlace; dropped: string[] } {
  const params = new URLSearchParams(query);
  const { view, dropped } = readView(query, columns, sortable);
  return {
    place: {
      folder: params.get("folder") ?? "",
      search: view.search,
      everywhere: params.get("everywhere") === "1",
      filter: view.filter,
      ...(view.sort ? { sort: view.sort } : {}),
      page: view.page,
      ...(view.size ? { size: view.size } : {}),
      layout: params.get("layout") === "list" ? "list" : "grid",
    },
    dropped,
  };
}

export function writePlace(place: AssetPlace): string {
  const params = new URLSearchParams();
  if (place.folder) params.set("folder", place.folder);
  if (place.everywhere && place.search) params.set("everywhere", "1");
  for (const [key, value] of new URLSearchParams(writeView({ search: place.search, filter: place.filter, page: place.page, ...(place.size ? { size: place.size } : {}), ...(place.sort ? { sort: place.sort } : {}) }, ASSET_PAGE_SIZE))) params.append(key, value);
  if (place.layout === "list") params.set("layout", "list");
  const text = params.toString();
  return text ? `?${text}` : "";
}

/** "Article Share Images/2024" is "2024". */
export const folderName = (path: string) => path.split("/").at(-1) ?? path;
/** The folders a path is in, outermost first, and the path itself. */
export const trailOf = (path: string) => path.split("/").map((_, index, names) => names.slice(0, index + 1).join("/"));
export const isWithin = (path: string, folder: string) => path === folder || path.startsWith(`${folder}/`);
