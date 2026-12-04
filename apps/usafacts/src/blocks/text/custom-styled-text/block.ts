import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const customStyledText = component(deferred(() => import("./CustomStyledText")), {
  name: "CustomStyledText",
  mode: "static",
  group: "Content",
  props: {
    text: f.richText({
      headings: [1, 2, 3, 4, 5, 6],
      colors: "palette",
      highlights: "highlight",
      sizes: "text",
      tables: true,
      indent: true,
    }),
    display: f.select(["block", "inline", "inline-block"], { default: "block", group: "Advanced" }),
    boxDecorationBreak: f.select(["slice", "clone"], { default: "slice", group: "Advanced" }),
  },
});
