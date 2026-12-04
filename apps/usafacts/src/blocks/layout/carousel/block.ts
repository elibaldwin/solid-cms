import { f } from "@cms/core";
import { component } from "@cms/solid";
import { islands } from "../../../islands";

export const carousel = component(islands.Carousel, {
  name: "Carousel",
  mode: "interactive",
  group: "Layout",
  props: {
    centerColumns: f.select(["0", "6", "8", "10", "12"], { label: "Desktop centered column width", default: "12" }),
  },
  slots: { children: {} },
});
