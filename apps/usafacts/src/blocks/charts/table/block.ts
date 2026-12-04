import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const table = component(deferred(() => import("./Table")), {
  name: "Table",
  mode: "static",
  group: "Charts",
  props: {
    tableContent: f.json({ required: true }),
    maxRows: f.number({ label: "Rows shown before See all", default: 10 }),
    siblings: f.pageQuery("siblings"),
  },
});
