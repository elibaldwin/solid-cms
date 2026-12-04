import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const guideTileGrid = component(deferred(() => import("./GuideTileGrid")), {
  name: "GuideTileGrid",
  label: "Guide Tile Grid",
  mode: "static",
  group: "Layout",
  props: {
    useHorizontalMobileLayout: f.boolean({ label: "Scroll sideways on a phone", help: "On a phone, the tiles sit in one row that scrolls, instead of one under another.", default: false }),
  },
  slots: { children: {} },
});
