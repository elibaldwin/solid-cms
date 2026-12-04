import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const collapsibleSection = component(deferred(() => import("./CollapsibleSection")), {
  name: "CollapsibleSection",
  label: "Read More Section",
  mode: "static",
  group: "Layout",
  props: {
    expandText: f.text({ required: true }),
    collapseText: f.text({ required: true }),
    buttonType: f.select(["Text button", "Button"], { default: "Text button" }),
    size: f.select(["Small", "Large"], { default: "Large", showIf: { field: "buttonType", equals: "Button" } }),
    color: f.select(
      ["Default", "Light grey", "Dark grey", "Black", "White on dark", "White on brand", "Light grey on grey"],
      { default: "Default", showIf: { field: "buttonType", equals: "Button" } },
    ),
    fill: f.boolean({
      help: "Off draws an outline. Light grey and Light grey on grey have no outline, so they stay filled.",
      default: true,
    }),
  },
  slots: { children: {} },
});
