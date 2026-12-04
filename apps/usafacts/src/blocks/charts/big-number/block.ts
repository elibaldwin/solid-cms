import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const bigNumber = component(deferred(() => import("./BigNumber")), {
  name: "BigNumber",
  label: "Big Number",
  mode: "static",
  group: "Charts",
  props: {
    context: f.text(),
    value: f.text({ required: true }),
    unit: f.text(),
    sentence: f.text({ required: true }),
  },
});
