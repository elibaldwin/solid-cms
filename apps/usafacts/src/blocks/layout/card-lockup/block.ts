import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const cardLockup = component(deferred(() => import("./CardLockup")), {
  name: "CardLockup",
  mode: "static",
  group: "Layout",
  props: {
    desktopColumns: f.select(["2", "3", "4"], {
      label: "Columns on desktop",
      help: "Tablets show 2 columns, and phones 1.",
      default: "4",
    }),
  },
  slots: { children: {} },
});
