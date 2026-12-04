import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const abTestWrapper = component(deferred(() => import("./ABTestWrapper")), {
  name: "ABTestWrapper",
  label: "A/B Test Wrapper",
  mode: "static",
  group: "Content",
  props: {
    featureFlag: f.text({ required: true }),
    controlKey: f.text({ default: "control" }),
    variantKey: f.text({ default: "variant" }),
    otherVariants: f.array(
      f.object({ key: f.text({ label: "Variant key" }) }),
    ),
  },
  slots: { control: {}, variant: {} },
});
