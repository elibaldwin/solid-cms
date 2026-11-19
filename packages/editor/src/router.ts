import { createSignal } from "solid-js";

export interface Router {
  path: () => string;
  navigate(to: string): void;
  /** Props for an anchor that navigates without a page load. */
  link(to: string): { href: string; onClick: (event: MouseEvent) => void };
  dispose(): void;
}

/** The editor has a handful of routes, so the History API and one signal are all the routing it needs. */
export function createRouter(): Router {
  const [path, setPath] = createSignal(location.pathname);
  const onPop = () => setPath(location.pathname);
  window.addEventListener("popstate", onPop);
  const navigate = (to: string) => {
    history.pushState(null, "", to);
    setPath(to);
  };
  return {
    path,
    navigate,
    link: (to) => ({
      href: to,
      onClick(event) {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
        event.preventDefault();
        navigate(to);
      },
    }),
    dispose: () => window.removeEventListener("popstate", onPop),
  };
}
