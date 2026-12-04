import { f } from "@cms/core";
import { component } from "@cms/solid";
import { islands } from "../../../islands";

export const videoSeries = component(islands.VideoSeries, {
  name: "VideoSeries",
  label: "Video Series",
  mode: "interactive",
  group: "Layout",
  props: {
    headline: f.text({ label: "Headline", help: "Optional. Leave blank to hide the headline." }),
    authorName: f.text({
      label: "Author name",
      help: "Optional. Shown below the headline next to the avatar. Leave blank to hide the author row.",
    }),
    authorAvatar: f.image({ label: "Author avatar", help: "Optional. Recommended size: 72x72px." }),
    layout: f.select(["carousel", "grid"], { label: "Layout", default: "carousel" }),
    arrowsAtTop: f.boolean({
      label: "Show arrows at top",
      help: "Only applies to the carousel layout. Shows the carousel arrows at the top, aligned with the headline, instead of below the videos.",
      default: false,
      showIf: { field: "layout", equals: "carousel" },
    }),
    background: f.select(["white", "gray"], { default: "white" }),
    metadataType: f.select(["episode", "releaseDate"], {
      label: "Show on each card",
      help: "Choose one label style for the whole series — episode number or release date, not both. Coming-soon placeholder cards ignore this and always show whichever of episode number / release date is filled in.",
      default: "episode",
    }),
    videos: f.array(
      f.object({
        title: f.text({ label: "Title", required: true }),
        comingSoon: f.boolean({
          label: "Coming soon placeholder",
          help: "Shows a non-clickable placeholder card with a “coming soon” banner instead of a published video.",
          default: false,
        }),
        url: f.text({ address: true,
          label: "Destination URL",
          help: "Required for published videos. Hidden for coming-soon placeholders.",
          showIf: { field: "comingSoon", set: false },
        }),
        duration: f.text({
          label: "Duration",
          help: "Shown in the bottom-right of the thumbnail (for example: 9:33).",
          showIf: { field: "comingSoon", set: false },
        }),
        image: f.image({ label: "Thumbnail image", help: "Upload a thumbnail, or use the YouTube field below." }),
        youtube: f.text({
          label: "YouTube ID or URL",
          help: "Used only to populate the thumbnail image when no image is uploaded. The card still links to the Destination URL, not YouTube.",
          showIf: { field: "comingSoon", set: false },
        }),
        episodeNumber: f.number({
          label: "Episode number",
          help: "Shown on published cards when “Show on each card” is set to “Episode number”, and on coming-soon cards whenever it is filled in.",
        }),
        releaseDate: f.datetime({
          label: "Release date",
          help: "Shown on published cards when “Show on each card” is set to “Release date”, and on coming-soon cards whenever it is filled in.",
          showIf: { field: "comingSoon", set: false },
        }),
        comingSoonBannerText: f.text({
          label: "Banner text",
          help: "Shown in the top-left corner of the placeholder thumbnail. Defaults to “COMING SOON” if left blank.",
          default: "COMING SOON",
          showIf: { field: "comingSoon", set: true },
        }),
        comingSoonReleaseDate: f.text({
          label: "Release date (text)",
          help: "Optional free text, e.g. “Coming Oct 11th” -- this is not a date picker.",
          showIf: { field: "comingSoon", set: true },
        }),
      }),
      { label: "Videos", help: "Add between 2 and 20 videos.", required: true },
    ),
    seeAllUrl: f.text({ address: true, label: "See all button url", help: "Optional. Leave blank to hide the button." }),
    seeAllText: f.text({ label: "See all button text", default: "See all videos" }),
    bottomPadding: f.boolean({ label: "Bottom padding?", help: "Adds space below the video series.", default: true }),
  },
});
