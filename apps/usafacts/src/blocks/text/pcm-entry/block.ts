import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const pcmEntry = component(deferred(() => import("./PCMEntry")), {
  name: "PCMEntry",
  mode: "static",
  group: "Custom components",
  props: {
    variant: f.select(["default", "aside"], {
      help: "default for the full card, or aside for the narrow one in an article's sidebar.",
      default: "default",
    }),
    title: f.text({ default: "Ask the data" }),
    description: f.text(),
    image: f.image(),
    question: f.text({
      help: "The question the box starts with.",
      default: "Where do my tax dollars go?",
    }),
    analyticsEvent: f.text({
      help: "Add title for a custom analytics event that fires when user clicks on the card or submits a value",
    }),
  },
});
