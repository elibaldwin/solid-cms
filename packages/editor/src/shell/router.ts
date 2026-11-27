import { createSignal } from "solid-js";

/** Asked before the editor leaves a screen. Resolving false keeps it where it is. */
export type LeaveGuard = (to: string) => boolean | Promise<boolean>;

export interface Router {
  path: () => string;
  /** The address's query, "?" and all: where a list keeps its view (URL-1). */
  search: () => string;
  /**
   * Goes to another screen, once every guard agrees. `force` skips them: after a delete, there is nothing left to guard.
   * `replace` takes the current screen's place in the history, for an address that only leads elsewhere.
   */
  navigate(to: string, options?: { force?: boolean; replace?: boolean }): void;
  /** Changes the address without leaving the screen: view state kept in the query, say. */
  replace(url: string): void;
  /** Props for an anchor that navigates without a page load. */
  link(to: string): { href: string; onClick: (event: MouseEvent) => void };
  /**
   * Adds a guard asked before every way out of the current screen (SAFE-5): links, `navigate`, and the browser's Back
   * and Forward. Returns a function that removes it.
   */
  beforeLeave(guard: LeaveGuard): () => void;
  dispose(): void;
}

/** The editor has a handful of routes, so the History API and one signal are all the routing it needs. */
export function createRouter(): Router {
  const [path, setPath] = createSignal(location.pathname);
  const [search, setSearch] = createSignal(location.search);
  const guards = new Set<LeaveGuard>();
  /** Where the editor is, query included: what Back goes back to when a guard says no. */
  let here = location.pathname + location.search;
  /** Set while the router itself steps back through history, after the guards agreed. */
  let stepping = false;
  const allowed = async (to: string) => {
    for (const guard of guards) if (!(await guard(to))) return false;
    return true;
  };
  const go = (to: string, replace = false) => {
    if (replace) history.replaceState(null, "", to);
    else history.pushState(null, "", to);
    here = to;
    const url = new URL(to, location.href);
    setPath(url.pathname);
    setSearch(url.search);
  };
  const onPop = () => {
    const to = location.pathname + location.search;
    if (stepping || guards.size === 0) {
      stepping = false;
      here = to;
      setPath(location.pathname);
      setSearch(location.search);
      return;
    }
    // Back has already moved the address: put it back until the guards answer.
    history.pushState(null, "", here);
    void allowed(to).then((ok) => {
      if (!ok) return;
      stepping = true;
      history.back();
    });
  };
  window.addEventListener("popstate", onPop);
  const navigate = (to: string, options: { force?: boolean; replace?: boolean } = {}) => {
    if (options.force || guards.size === 0) return go(to, options.replace);
    void allowed(to).then((ok) => ok && go(to, options.replace));
  };
  return {
    path,
    search,
    navigate,
    replace(url) {
      history.replaceState(history.state, "", url);
      here = url;
      setSearch(new URL(url, location.href).search);
    },
    link: (to) => ({
      href: to,
      onClick(event) {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
        event.preventDefault();
        navigate(to);
      },
    }),
    beforeLeave(guard) {
      guards.add(guard);
      return () => guards.delete(guard);
    },
    dispose: () => window.removeEventListener("popstate", onPop),
  };
}
