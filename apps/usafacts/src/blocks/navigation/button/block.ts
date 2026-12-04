import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const button = component(deferred(() => import("./Button")), {
  name: "Button",
  mode: "static",
  group: "Navigation",
  props: {
    title: f.text({ required: true }),
    url: f.text({ address: true }),
    size: f.select(["Small", "Large"], { default: "Large" }),
    color: f.select(
      ["Default", "Light grey", "Dark grey", "Black", "White on dark", "White on brand", "Light grey on grey"],
      { default: "Default" },
    ),
    fill: f.boolean({
      help: "Off draws an outline. Light grey and Light grey on grey have no outline, so they stay filled.",
      default: true,
    }),
    iconPosition: f.select(["None", "Left", "Right", "Alone"], { label: "Icon", default: "None" }),
    iconName: f.select(["alert", "arrow-down", "arrow-left", "arrow-right", "arrow-right-full", "arrow-up", "checkmark", "close", "download", "external", "filter", "location", "question", "search"], { label: "Icon choice", input: "icon" }),
    linkType: f.select(["Standard", "Download"], {
      help: "Download saves the file, under the name below, for an address on this site. A link to another site opens instead.",
      default: "Standard",
    }),
    downloadFileName: f.text({
      label: "Download filename",
      help: "The name the file is saved under. Optional.",
      showIf: { field: "linkType", equals: "Download" },
    }),
    fullWidth: f.boolean({ default: false }),
    openInNewWindow: f.boolean({ default: false }),
    style: f.select(
      ["Primary", "Secondary on white", "Secondary on grey", "Secondary on dark", "Secondary on color"],
      {
        help: "The older way to set the look. It applies while Fill and Color are at their defaults: use those for new buttons.",
        group: "Advanced",
      },
    ),
  },
});
