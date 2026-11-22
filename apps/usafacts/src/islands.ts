import { lazy } from "solid-js";

/** The interactive components, by registered name, each loaded on demand. The client entry imports this, not the config. */
export const islands = {
  FlourishLive: lazy(() => import("./components/answer/FlourishLive")),
};
