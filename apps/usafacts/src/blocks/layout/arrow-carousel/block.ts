import { f } from "@cms/core";
import { component } from "@cms/solid";
import { islands } from "../../../islands";

export const arrowCarousel = component(islands.ArrowCarousel, {
  name: "ArrowCarousel",
  mode: "interactive",
  group: "Layout",
  props: {
    buttonLocation: f.select(["top", "bottom"], { default: "bottom" }),
    arrowColor: f.select(
      ["Default", "Light grey", "Dark grey", "Black", "White on dark", "White on brand", "Light grey on grey"],
      {
        label: "Arrow button color",
        help: "Leave blank to use the default arrow style. Pick a color to use the shared button styles (which carry their own hover states).",
      },
    ),
    arrowSize: f.select(["Small", "Large"], {
      label: "Arrow size",
      default: "Large",
      showIf: { field: "arrowColor", set: true },
    }),
    arrowFill: f.boolean({
      label: "Arrow button fill",
      help: "Filled vs. outlined. Not shown for \"Light grey\" or \"Light grey on grey\" -- those colors have no outline treatment in the design.",
      default: true,
    }),
    ctaButton1: f.object(
      {
        title: f.text(),
        url: f.text({ address: true }),
        size: f.select(["Small", "Large"], { default: "Small" }),
        fill: f.boolean({
          help: "Filled vs. outlined. Not shown for \"Light grey\" or \"Light grey on grey\" -- those colors have no outline treatment in the design.",
          default: true,
        }),
        color: f.select(
          ["Default", "Light grey", "Dark grey", "Black", "White on dark", "White on brand", "Light grey on grey"],
          { default: "Default" },
        ),
        iconPosition: f.select(["None", "Left", "Right", "Alone"], { label: "Icon", default: "None" }),
        iconName: f.select(["alert", "arrow-down", "arrow-left", "arrow-right", "arrow-right-full", "arrow-up", "checkmark", "close", "download", "external", "filter", "location", "question", "search"], { label: "Icon choice", input: "icon" }),
        linkType: f.select(["Standard", "Download"], {
          help: "Download saves the file, under the name below, for an address on this site. A link to another site opens instead.",
          default: "Standard",
        }),
        downloadFileName: f.text({
          label: "Download filename",
          help: "Suggested filename for the downloaded file (optional)",
          showIf: { field: "linkType", equals: "Download" },
        }),
        openInNewWindow: f.boolean({ default: false }),
      },
      {
        label: "CTA button 1 (optional)",
        help: "Optional. Leave the title and URL blank to omit this button. CTA buttons appear on the left of the controls row.",
      },
    ),
    ctaButton2: f.object(
      {
        title: f.text(),
        url: f.text({ address: true }),
        size: f.select(["Small", "Large"], { default: "Small" }),
        fill: f.boolean({
          help: "Filled vs. outlined. Not shown for \"Light grey\" or \"Light grey on grey\" -- those colors have no outline treatment in the design.",
          default: true,
        }),
        color: f.select(
          ["Default", "Light grey", "Dark grey", "Black", "White on dark", "White on brand", "Light grey on grey"],
          { default: "Default" },
        ),
        iconPosition: f.select(["None", "Left", "Right", "Alone"], { label: "Icon", default: "None" }),
        iconName: f.select(["alert", "arrow-down", "arrow-left", "arrow-right", "arrow-right-full", "arrow-up", "checkmark", "close", "download", "external", "filter", "location", "question", "search"], { label: "Icon choice", input: "icon" }),
        linkType: f.select(["Standard", "Download"], {
          help: "Download saves the file, under the name below, for an address on this site. A link to another site opens instead.",
          default: "Standard",
        }),
        downloadFileName: f.text({
          label: "Download filename",
          help: "Suggested filename for the downloaded file (optional)",
          showIf: { field: "linkType", equals: "Download" },
        }),
        openInNewWindow: f.boolean({ default: false }),
      },
      { label: "CTA button 2 (optional)", help: "Optional. Leave the title and URL blank to omit this button." },
    ),
    buttonColor: f.select(["white", "black"], { help: "Choose the button color for the arrow carousel", default: "white" }),
    hoverColor: f.select(["pink", "black"], { help: "Choose the hover color for the arrow buttons", default: "pink" }),
    enableImpressionAnalytics: f.boolean({
      label: "Enable impression analytics",
      help: "Sends an arrow_carousel_impression event once, the first time this carousel scrolls into view. Off by default so only the placements analytics asks for are tracked.",
      default: false,
    }),
    carouselTitle: f.text({
      label: "Carousel name (analytics)",
      help: "Identifies this carousel in the impression event (reported as carousel_title).",
      showIf: { field: "enableImpressionAnalytics", set: true },
    }),
    negativeMargin: f.boolean({
      help: "Use this for layouts in which text overlaps with top of carousel. On Desktop it will have a negative margin of 62px and mobile positive 32px margin",
      default: false,
    }),
  },
  slots: { children: {} },
});
