import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const featuredVideo = component(deferred(() => import("./FeaturedVideo")), {
  name: "FeaturedVideo",
  label: "Featured Video",
  mode: "static",
  group: "Content",
  props: {
    heading: f.text({
      label: "Section label",
      help: "Small label above the component. Defaults to “Featured”.",
      default: "Featured",
    }),
    youtubeUrlOrId: f.text({
      label: "YouTube URL or video ID",
      help: "Optional. Can be used to populate the thumbnail and duration. If usafacts url is undefined the component will link directly to the video",
    }),
    usafactsUrl: f.text({ address: true, label: "USAFacts page URL", help: "Featured USAFacts page that this component links to." }),
    thumbnail: f.image({
      label: "Thumbnail",
      help: "Overrides thumbnail from Youtube. Required when there is no YouTube URL.",
    }),
    duration: f.text({
      label: "Duration",
      help: "Optional badge, overrides value pulled from YouTube when a video is provided.",
    }),
    title: f.text({ required: true }),
    description: f.richText({
      headings: [1, 2, 3, 4, 5, 6],
      colors: "palette",
      highlights: "highlight",
      sizes: "text",
      tables: true,
      indent: true,
      help: "Supports bold, italics, bullets, and the pink highlight treatment.",
    }),
    showButton: f.boolean({ label: "Show button", default: true }),
    buttonText: f.text({ label: "Button text", default: "Open episode" }),
    buttonUrl: f.text({ address: true,
      label: "Button destination",
      help: "Defaults to the component’s destination when left empty.",
    }),
    bottomPadding: f.boolean({
      label: "Bottom padding?",
      help: "Adds space below the featured video.",
      default: true,
    }),
  },
});
