import { lazy } from "solid-js";

/** The interactive components, by registered name, each loaded on demand. The client entry imports this, not the config. */
export const islands = {
  BreakingBanner: lazy(() => import("./components/BreakingBanner")),
  Newsletter: lazy(() => import("./components/Newsletter")),
  ShareMenu: lazy(() => import("./components/ShareMenu")),
  SchemeToggle: lazy(() => import("./components/SchemeToggle")),
};
