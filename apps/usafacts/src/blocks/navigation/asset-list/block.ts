import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const assetList = component(deferred(() => import("./AssetList")), {
  name: "AssetList",
  label: "Asset List",
  mode: "static",
  group: "Content",
  props: {
    number: f.number({
      label: "Number",
      help: "Zero-padded automatically, e.g. 1 becomes \"01.\"",
      required: true,
      default: 1,
    }),
    title: f.text({ label: "Title", required: true }),
    titleUrl: f.text({ address: true,
      label: "Title link",
      help: "A page's address, a YouTube address, or a YouTube video's id.",
    }),
    titleOpenInNewWindow: f.boolean({
      label: "Open title link in new window",
      default: false,
      showIf: { field: "titleUrl", set: true },
    }),
    downloadAllLabel: f.text({
      label: "Download all button label",
      help: "Leave blank to use the localized default (\"Download all\" in English).",
    }),
    showDivider: f.boolean({ label: "Show divider line", default: true }),
    showTopDivider: f.boolean({
      label: "Show divider above this item",
      help: "Turn on only for the first item in a stacked list - every item already shows a divider below it, so turning this on for later items doubles the line.",
      default: false,
    }),
    thumbnail: f.image({
      label: "Thumbnail",
      help: "Shown beside the item. A video's own thumbnail isn't fetched from YouTube, so upload one.",
    }),
    thumbnailUrl: f.text({
      label: "Thumbnail link",
      help: "Where the thumbnail and its Watch button go: a page's address, a YouTube address, or a YouTube video's id.",
      required: true,
    }),
    showWatchButton: f.boolean({ label: "Show Watch button overlay", default: true }),
    watchButtonLabel: f.text({
      label: "Watch button text",
      help: "Leave blank to use the localized default (\"Watch\" in English).",
    }),
    buttons: f.json({ label: "Buttons" }),
  },
});
