import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const group = component(deferred(() => import("./Group")), {
  name: "Group",
  mode: "static",
  group: "Layout",
  props: {
    analyticsTag: f.text({
      label: "Analytics Tag",
      help: "Optional. Added as component_group to every link click inside this group (e.g. home_featured_lockup). Use snake_case.",
    }),
  },
  slots: { children: {} },
});
