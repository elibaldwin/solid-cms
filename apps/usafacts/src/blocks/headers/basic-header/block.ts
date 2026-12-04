import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const basicHeader = component(deferred(() => import("./BasicHeader")), {
  name: "BasicHeader",
  label: "Basic Header",
  mode: "static",
  group: "Layout",
  props: {
    title: f.text({ help: "The title should be less than 30 characters", required: true }),
    description: f.multiline({ help: "The description should be ~150-350 characters", required: true }),
    image: f.image({ help: "Optional icon or image to display in the header" }),
  },
});
