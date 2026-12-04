import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const iconTitle = component(deferred(() => import("./IconTitle")), {
  name: "IconTitle",
  label: "Icon Title",
  mode: "static",
  group: "Content",
  props: {
    text: f.richText({
      headings: [1, 2, 3, 4, 5, 6],
      colors: "palette",
      highlights: "highlight",
      sizes: "text",
      tables: true,
      indent: true,
      required: true,
    }),
    icon: f.select(["none", "library", "upload"], { default: "none" }),
    iconName: f.select(["arrow-down-64", "arrow-left-64", "arrow-right-64", "arrow-up-64", "book-64", "checkmark-64", "clock-64", "close-64", "data-64", "definition-64", "download-64", "external-64", "filter-64", "globe-64", "hand-tap-64", "info-64", "map-64", "minus-64", "plus-64", "question-circle-64", "search-64", "thumbs-down-64", "thumbs-down-filled-64", "thumbs-up-64", "thumbs-up-filled-64", "trending-64"], {
      input: "icon",
      showIf: { field: "icon", equals: "library" },
    }),
    iconImage: f.image({ showIf: { field: "icon", equals: "upload" } }),
    badge: f.select(["none", "text", "upload"], { default: "none" }),
    badgeText: f.text({ showIf: { field: "badge", equals: "text" } }),
    badgeColor: f.select(["grey", "orange", "red", "magenta", "purple", "indigo", "blue", "green", "lavender", "olive", "yellow"], {
      label: "Badge Color (300 shade)",
      help: "Select a color family; the 300 shade will be used",
      default: "yellow",
      showIf: { field: "badge", equals: "text" },
    }),
    badgeImage: f.image({ showIf: { field: "badge", equals: "upload" } }),
  },
});
