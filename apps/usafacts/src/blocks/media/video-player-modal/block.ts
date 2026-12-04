import { f } from "@cms/core";
import { component } from "@cms/solid";
import { islands } from "../../../islands";

export const videoPlayerModal = component(islands.VideoPlayerModal, {
  name: "VideoPlayerModal",
  label: "Video Player Modal",
  mode: "interactive",
  group: "Custom components",
  props: {
    youtubeId: f.text({
      label: "YouTube ID or URL",
      help: "Accepts a video ID (dQw4w9WgXcQ) or a full YouTube URL (https://www.youtube.com/watch?v=dQw4w9WgXcQ)",
      required: true,
    }),
    heading: f.text(),
    subheading: f.multiline(),
    isLightboxHidden: f.boolean({
      label: "Hide Lightbox",
      help: "When enabled, videos play inline instead of in a lightbox modal",
    }),
    shouldAutoplay: f.boolean({
      label: "Autoplay Video",
      help: "When enabled, the video starts playing as soon as the modal opens, instead of waiting for a second click on the thumbnail.",
    }),
    isMuted: f.boolean({
      label: "Start Muted",
      help: "When enabled, the video starts with its audio muted. Viewers can unmute using the player controls.",
    }),
  },
  slots: { children: {} },
});
