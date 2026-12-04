import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const guideSectionWrapper = component(deferred(() => import("./GuideSectionWrapper")), {
  name: "GuideSectionWrapper",
  label: "Guide Section",
  mode: "static",
  group: "Layout",
  props: {
    title: f.text({ label: "Title", help: "The section's heading. The guide's Jump to list shows it." }),
    description: f.text({ label: "Description", help: "A line under the heading on what the section covers." }),
  },
  slots: { children: {} },
});
