import { f } from "@cms/core";
import { component } from "@cms/solid";
import { islands } from "../../../islands";

export const analyticsVideo = component(islands.AnalyticsVideo, {
  name: "AnalyticsVideo",
  label: "Video",
  mode: "interactive",
  group: "Custom components",
  props: {
    url: f.text({ address: true, label: "Video URL", help: "A YouTube or Vimeo address." }),
    title: f.text({ help: "Names the video for screen readers." }),
    thumbnail: f.image({ help: "Shown until the reader presses play." }),
    isLightboxHidden: f.boolean({
      label: "Play on the page",
      help: "Plays the video in place instead of in a lightbox.",
    }),
    shouldAutoplay: f.boolean({
      label: "Autoplay Video",
      help: "Not used here: a video starts only when the reader presses play.",
    }),
    isMuted: f.boolean({
      label: "Start Muted",
      help: "Not used here: the host's player starts with sound.",
    }),
    videoConfig: f.ref("interactive-video-configuration", {
      select: {
        videoId: true,
        desktopVideoId: true,
        videoTitle: true,
        pauseEnabled: true,
        pauseDuration: true,
        splashScreen: true,
        source: true,
        areAnnotationTriggersEnabled: true,
        areDismissedAnnotationsRemembered: true,
        youtubePlayerOptions: true,
        annotations: true,
      },
      label: "Video Configuration",
      help: "Metadata and configuration for the video",
    }),
  },
});
