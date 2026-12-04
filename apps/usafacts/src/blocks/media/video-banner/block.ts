import { f } from "@cms/core";
import { component } from "@cms/solid";
import { islands } from "../../../islands";

export const videoBanner = component(islands.VideoBanner, {
  name: "VideoBanner",
  label: "Video Banner",
  mode: "interactive",
  group: "Layout",
  props: {
    videoUrl: f.text({ label: "Video URL", help: "YouTube or Vimeo URL for the banner video", required: true }),
    videoThumbnail: f.image({ label: "Video Thumbnail", help: "Thumbnail shown before the video plays" }),
    videoTitle: f.text({
      label: "Video title",
      help: "Names the video for screen readers. Leave it empty to use the banner's title.",
    }),
    videoDuration: f.text({ label: "Video length", help: "As 9:33." }),
    title: f.text({ help: "Main banner headline", required: true }),
    description: f.multiline(),
    currentPage: f.text({ help: "Optional. Current page label shown as the last breadcrumb item" }),
    currentPageUrl: f.text({ address: true, help: "Link for the current page breadcrumb item (optional)" }),
    breadcrumbPages: f.array(f.object({ title: f.text({ required: true }), url: f.text({ required: true }) }), {
      help: "Parent pages shown in the breadcrumb",
    }),
    episodeNumber: f.text({ help: "Shown as an \"Episode N\" tag to the right of the breadcrumb" }),
    byline: f.array(
      f.object({ avatar: f.image({ help: "Circular avatar image" }), text: f.text({ required: true }) }),
      { help: "Up to two byline items (avatar + text). Extra items are ignored." },
    ),
    jumpLinkText: f.text({ help: "Text for the jump link button", default: "Jump to class materials" }),
    jumpLinkAnchorId: f.text({
      help: "Id of the on-page section to scroll to (e.g. \"class-materials\"). The jump link only shows when set.",
    }),
  },
});
