import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const symbolSkeleton = component(deferred(() => import("./SymbolSkeleton")), {
  name: "SymbolSkeleton",
  label: "Symbol Skeleton",
  mode: "static",
  group: "Layout",
  props: {
    height: f.object(
      {
        mobile: f.text({ label: "Mobile" }),
        tablet: f.text({ label: "Tablet" }),
        desktop: f.text({ label: "Desktop" }),
      },
      {
        label: "Height",
        help: "Heights for different breakpoints (px, pt, in, vw, vh, em, rem...). If no unit specified, it will default to px. Percentage units require the parent element to have a fixed height.",
      },
    ),
    width: f.object(
      {
        mobile: f.text({ label: "Mobile" }),
        tablet: f.text({ label: "Tablet" }),
        desktop: f.text({ label: "Desktop" }),
      },
      {
        label: "Width",
        help: "Widths for different breakpoints (px, pt, in, vw, vh, em, rem...). If no unit specified, it will default to px. Percentage units require the parent element to have a fixed width.",
      },
    ),
  },
  slots: { children: {} },
});
