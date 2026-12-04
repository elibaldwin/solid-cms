import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const divider = component(deferred(() => import("./Divider")), {
  name: "Divider",
  label: "Horizontal Divider",
  mode: "static",
  group: "Layout",
  props: {
    color: f.select(["Hairline on grey", "Hairline on white", "Hairline on dark"], { help: "Hairline on white, Hairline on grey or Hairline on dark.", default: "Hairline on white" }),
  },
});

export const dividerBlock = component(deferred(() => import("./Divider")), {
  name: "DividerBlock",
  mode: "static",
  group: "Not registered",
  props: {
    color: f.text(),
  },
});
