import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const updatedDate = component(deferred(() => import("./UpdatedDate")), {
  name: "UpdatedDate",
  label: "Updated Date",
  mode: "static",
  group: "Content",
  props: {
    showIcon: f.boolean({ default: false }),
  },
});
