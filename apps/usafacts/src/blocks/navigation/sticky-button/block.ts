import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const stickyButton = component(deferred(() => import("./StickyButton")), {
  name: "StickyButton",
  label: "Sticky Button",
  mode: "static",
  group: "Navigation",
  props: {
    title: f.text({ required: true, default: "Sign the petition" }),
    url: f.text({ address: true, help: "External or internal URL to navigate to" }),
    anchorId: f.text({ help: "The ID of a section to scroll to (e.g. \"sign\")" }),
    hideAnchorId: f.text({
      help: "The ID of a section that, when visible, will hide this button. Use \"site-footer\" to hide it before the footer.",
      default: "site-footer",
    }),
    size: f.select(["Small", "Large"], { default: "Large" }),
    style: f.select(
      ["Primary", "Secondary on white", "Secondary on grey", "Secondary on dark", "Secondary on color"],
      { default: "Primary" },
    ),
    fullWidth: f.boolean({ help: "Stretches the button text to fill the container width", default: true }),
    variant: f.select(["default", "fullWidth"], { default: "default" }),
  },
});
