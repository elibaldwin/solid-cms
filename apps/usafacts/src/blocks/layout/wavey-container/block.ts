import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const waveyContainer = component(deferred(() => import("./WaveyContainer")), {
  name: "WaveyContainer",
  label: "Wavey Container",
  mode: "static",
  group: "Layout",
  props: {
    // LEGACY-2: the section's background and its wave.
    color: f.select(["Grey", "Yellow"], { label: "Color", default: "Grey" }),
  },
  slots: { children: {} },
});
