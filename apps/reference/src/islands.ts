import { lazy } from "solid-js";

/**
 * The interactive components, by registered name, each loaded on demand. `cms.config.ts` registers these same
 * objects, and the client entry imports this file instead of the config, so a published page's JavaScript holds
 * no types, tokens, plugins or static components.
 */
export const islands = {
  Accordion: lazy(() => import("./components/Accordion")),
  ProductCarousel: lazy(() => import("./components/ProductCarousel")),
  Tabs: lazy(() => import("./components/Tabs")),
  Newsletter: lazy(() => import("./components/Newsletter")),
  Disclosure: lazy(() => import("./components/Disclosure")),
};
