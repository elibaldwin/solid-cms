import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const missingSymbol = component(deferred(() => import("./MissingSymbol")), {
  name: "Missing symbol",
  mode: "static",
  group: "Builder",
  props: {
    symbol: f.text(),
  },
});
