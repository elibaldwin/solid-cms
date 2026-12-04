import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const spacer = component(deferred(() => import("./Spacer")), {
  name: "Spacer",
  mode: "static",
  group: "Layout",
  props: {
    size: f.select(["Base S", "Base M", "Base L", "XXS", "XS", "S", "M", "L", "XL", "XXL"], {
      help: "Select a theme value for the spacer. The spacer height will be different on mobile and desktop matching our theme guidelines.",
      default: "XL",
    }),
  },
});
