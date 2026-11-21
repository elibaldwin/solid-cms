import { lazy } from "solid-js";

/** The interactive components, by registered name, each loaded on demand. The client entry imports this, not the config. */
export const islands = {
  OpenNow: lazy(() => import("./components/OpenNow")),
  MenuBoard: lazy(() => import("./components/MenuBoard")),
  Gallery: lazy(() => import("./components/Gallery")),
  Reservation: lazy(() => import("./components/Reservation")),
  SchemeToggle: lazy(() => import("./components/SchemeToggle")),
};
