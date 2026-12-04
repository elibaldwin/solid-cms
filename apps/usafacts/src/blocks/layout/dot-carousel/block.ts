import { f } from "@cms/core";
import { component } from "@cms/solid";
import { islands } from "../../../islands";

export const dotCarousel = component(islands.DotCarousel, {
  name: "DotCarousel",
  mode: "interactive",
  group: "Layout",
  props: {
    columnSpan: f.text({ label: "Column span", default: "3 / 11" }),
  },
  slots: { children: {} },
});
