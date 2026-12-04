import { f } from "@cms/core";
import { component } from "@cms/solid";
import { islands } from "../../../islands";

export const contentModal = component(islands.ContentModal, {
  name: "ContentModal",
  label: "Sheet",
  mode: "interactive",
  group: "Layout",
  props: {
    triggerLabel: f.text({
      label: "Button label",
      help: "Label shown on the built-in trigger button",
      required: true,
    }),
    triggerType: f.select(["inlineButton", "stickyButton", "stickyBanner"], {
      label: "Trigger type",
      help: "Inline: normal button in the layout. Sticky button: floating pill at bottom. Sticky banner: full-width bar at bottom.",
      default: "inlineButton",
    }),
    stickyButtonVariant: f.select(["default", "fullWidth"], {
      label: "Sticky button variant (deprecated)",
      default: "default",
      group: "Hidden in Builder",
    }),
    hideAnchorId: f.text({
      label: "Hide when visible",
      help: "The ID of a section that, when visible, will hide this button. Use \"site-footer\" to hide it before the footer.",
      default: "site-footer",
      showIf: { field: "triggerType", in: ["stickyButton", "stickyBanner"] },
    }),
    triggerStyle: f.select(["primary", "secondary"], {
      label: "Button style",
      help: "Visual style for the built-in trigger button",
    }),
    jumplinks: f.array(
      f.object({
        text: f.text({ help: "Label for this jump link", required: true }),
        targetId: f.text({ help: "Element id to scroll to (must exist in the modal body)", required: true }),
      }),
      {
        label: "Jump links",
        help: "Optional links that scroll to ids inside the modal content (same id as an element in the blocks above)",
      },
    ),
    title: f.text({ help: "Accessible title for screen readers (not shown on screen)" }),
    modalId: f.text({
      help: "Optional id so other components can open this modal (e.g. set the same value on Peakaboo collapse “Content modal id”).",
    }),
    position: f.select(["left", "right"], { help: "Which side the modal slides in from" }),
  },
  slots: { blocks: {} },
});
