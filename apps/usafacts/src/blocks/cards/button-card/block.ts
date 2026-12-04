import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const buttonCard = component(deferred(() => import("./ButtonCard")), {
  name: "ButtonCard",
  label: "Button Card",
  mode: "static",
  group: "Content",
  props: {
    title: f.richText({
      headings: [1, 2, 3, 4, 5, 6],
      colors: "palette",
      highlights: "highlight",
      sizes: "text",
      tables: true,
      indent: true,
      required: true,
    }),
    description: f.richText({
      headings: [1, 2, 3, 4, 5, 6],
      colors: "palette",
      highlights: "highlight",
      sizes: "text",
      tables: true,
      indent: true,
    }),
    image: f.image(),
    background: f.select(["Grey", "White"], {
      label: "Background colour",
      help: "White auto-corrects any button color designed for a grey/dark/branded surface back to Default, since it would blend into a white card.",
      default: "Grey",
    }),
    buttonAlignment: f.select(["left", "right"], { label: "Button alignment", default: "left" }),
    button1: f.object(
      {
        title: f.text({ required: true }),
        url: f.text({ address: true, required: true }),
        fill: f.boolean({
          help: "Filled vs. outlined. Not shown for \"Light grey\" or \"Light grey on grey\" -- those colors have no outline treatment in the design.",
          default: true,
        }),
        color: f.select(
          ["Default", "Light grey", "Dark grey", "Black", "White on dark", "White on brand", "Light grey on grey"],
          {
            help: "Avoid \"Light grey\" colors, or \"White on...\" colors, when the card background is White.",
            default: "Default",
          },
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
      { label: "Button 1", required: true },
    ),
    button2: f.object(
      {
        title: f.text(),
        url: f.text({ address: true }),
        fill: f.boolean({
          help: "Filled vs. outlined. Not shown for \"Light grey\" or \"Light grey on grey\" -- those colors have no outline treatment in the design.",
          default: true,
        }),
        color: f.select(
          ["Default", "Light grey", "Dark grey", "Black", "White on dark", "White on brand", "Light grey on grey"],
          {
            help: "Avoid \"Light grey\" colors, or \"White on...\" colors, when the card background is White.",
            default: "Default",
          },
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
        label: "Button 2 (optional)",
        help: "Leave the title and URL blank to omit a second button -- the card then treats Button 1 as the only button (and becomes fully clickable).",
      },
    ),
  },
});
