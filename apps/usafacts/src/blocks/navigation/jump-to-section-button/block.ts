import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const anchorScrollButton = component(deferred(() => import("./AnchorScrollButton")), {
  name: "AnchorScrollButton",
  label: "Jump to Section Button",
  mode: "static",
  group: "Custom components",
  props: {
    label: f.text({ help: "Text shown on the button", required: true, default: "Jump to sign" }),
    anchorId: f.text({ help: "The id of the section to scroll to (e.g. \"sign\")", required: true }),
    floating: f.boolean({
      help: "When enabled, the button floats fixed at the bottom of the screen and hides automatically when the target section is visible",
      default: false,
    }),
    style: f.select(["primary", "secondary"], { default: "primary" }),
  },
});
