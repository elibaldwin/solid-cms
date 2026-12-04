import { f } from "@cms/core";
import { component } from "@cms/solid";
import { islands } from "../../../islands";

export const autoplayCarousel = component(islands.AutoplayCarousel, {
  name: "AutoplayCarousel",
  label: "Autoplay Carousel",
  mode: "interactive",
  group: "Layout",
  props: {
    autoplayIntervalSeconds: f.number({
      label: "Seconds per slide",
      help: "How long each slide is shown before moving to the next one",
      default: 3,
    }),
  },
  slots: { children: {} },
});
