import { component, deferred } from "@cms/solid";

export const logoContainer = component(deferred(() => import("./LogoContainer")), {
  name: "LogoContainer",
  label: "Logo Container",
  mode: "static",
  group: "Layout",
  props: {},
  slots: { children: {} },
});
