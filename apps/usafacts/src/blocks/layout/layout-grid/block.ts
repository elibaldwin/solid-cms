import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const layoutGrid = component(deferred(() => import("./LayoutGrid")), {
  name: "LayoutGrid",
  label: "Layout Grid",
  mode: "static",
  group: "Layout",
  props: {
    showGridOverlay: f.boolean({ label: "Show Grid Overlay", default: false }),
  },
  slots: { children: {} },
});
