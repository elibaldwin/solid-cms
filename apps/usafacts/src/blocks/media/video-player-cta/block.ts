import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const videoPlayerCTA = component(deferred(() => import("./VideoPlayerCTA")), {
  name: "VideoPlayerCTA",
  label: "Video Player CTA",
  mode: "static",
  group: "Custom components",
  props: {
    buttonText: f.text({ help: "Text to display on the button", required: true, default: "Watch video overview" }),
    image: f.image({ help: "Image to display on the button", required: true }),
    title: f.text({ help: "title used for analytics" }),
  },
});
