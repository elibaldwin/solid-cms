import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const landingHeader = component(deferred(() => import("./LandingHeader")), {
  name: "LandingHeader",
  label: "Landing Header",
  mode: "static",
  group: "Layout",
  props: {
    title: f.text({ required: true }),
    description: f.text({ required: true }),
  },
  slots: { children: {} },
});
