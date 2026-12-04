import { f } from "@cms/core";
import { component } from "@cms/solid";
import { islands } from "../../../islands";

export const jumpToButton = component(islands.JumpToButton, {
  name: "JumpToButton",
  mode: "interactive",
  group: "Navigation",
  props: {
    includeH2: f.boolean({ label: "Include all H2 headings", default: true }),
    includeH3: f.boolean({ label: "Include all H3 headings", default: false }),
  },
});
