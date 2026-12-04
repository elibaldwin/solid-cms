import { component, deferred } from "@cms/solid";

export const linkedTilesSection = component(deferred(() => import("./LinkedTilesSection")), {
  name: "LinkedTilesSection",
  mode: "static",
  group: "Not registered",
  props: {},
  slots: { children: {} },
});
