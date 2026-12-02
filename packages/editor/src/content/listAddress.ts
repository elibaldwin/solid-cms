import { createMemo } from "solid-js";
import { useEnv } from "../shell/env";
import { PAGE_SIZES, readView, writeView, type ListView } from "./view";

/**
 * A list without filters kept in the address, as the others are (URL-1): its search, sort, page and page size, the
 * size and the column widths remembered for the person (TABLE-3, TABLE-4). `name` keeps them apart from other lists'.
 */
export function useListAddress(options: { name: string; here: () => string; defaultSize: number; sortable: (field: string) => boolean }) {
  const env = useEnv();
  const view = createMemo(() => readView(env.router.search(), [], options.sortable).view);
  // A change is made to the address as it is now, not the view the screen still shows while it loads.
  const latest = () => readView(location.search, [], options.sortable).view;
  const sizeKey = `list.size.${options.name}`;
  const widthsKey = `list.widths.${options.name}`;
  const chosenSize = () => {
    const stored = env.preference(sizeKey);
    return typeof stored === "number" && PAGE_SIZES.includes(stored) ? stored : undefined;
  };
  const size = () => view().size ?? chosenSize() ?? options.defaultSize;
  // Typing a search changes the address in place: one history entry for the words, not one a letter (URL-2).
  let typing = false;
  const show = (next: ListView, how: { typing?: boolean } = {}) => {
    const url = options.here() + writeView({ ...next, size: next.size ?? latest().size ?? chosenSize() }, options.defaultSize);
    if (how.typing && typing) env.router.replace(url);
    else env.router.navigate(url);
    typing = how.typing ?? false;
  };
  const widths = (): Record<string, number> => {
    const stored = env.preference(widthsKey);
    return stored && typeof stored === "object" && !Array.isArray(stored) ? (stored as Record<string, number>) : {};
  };
  return {
    view,
    size,
    search: (words: string) => show({ ...latest(), page: 1, search: words }, { typing: true }),
    endTyping: () => void (typing = false),
    page: (page: number) => show({ ...latest(), page }),
    setSize: (next: number) => {
      env.setPreference(sizeKey, next);
      show({ ...latest(), page: 1, size: next });
    },
    // A heading sorts up, then down, then back to the list's own order.
    sortBy: (field: string) => {
      const now = latest().sort;
      show({ ...latest(), page: 1, sort: now?.field !== field ? { field, direction: "asc" } : now.direction === "asc" ? { field, direction: "desc" } : undefined });
    },
    widths,
    resize: (column: string, width: number | undefined) => {
      const { [column]: _, ...rest } = widths();
      env.setPreference(widthsKey, width === undefined ? rest : { ...rest, [column]: width });
    },
  };
}
