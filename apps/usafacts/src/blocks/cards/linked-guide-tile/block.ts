import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const linkedGuideTile = component(deferred(() => import("./LinkedGuideTile")), {
  name: "LinkedGuideTile",
  label: "Linked Guide Tile",
  mode: "static",
  group: "Navigation",
  props: {
    size: f.select(["1/3", "2/3", "3/3"], {
      help: "Select a size corresponding to the desired width of the component on desktop.",
      default: "1/3",
    }),
    variant: f.select(["filled", "outline"], {
      help: "Select whether the tile should have a filled background or just an outline.",
      default: "filled",
    }),
    // REL-3 and MAP-7: the guide is a reference. A path stored here becomes one when the import is loaded again.
    guideUrl: f.ref("guide-page", {
      select: {
        title: true,
        description: true,
        path: true,
        seoNoindex: true,
        cardImage: true,
        thumbnail: true,
        highlightColor: { "500": true },
        answerBlocks: { $count: { components: ["Answer Card", "GuidePageAnswerSentence"] } },
      },
      label: "Guide page",
      help: "The guide the tile links to.",
    }),
    guide: f.ref("guide-page", {
      select: {
        title: true,
        description: true,
        path: true,
        seoNoindex: true,
        cardImage: true,
        thumbnail: true,
        highlightColor: true,
        answerBlocks: { $count: { components: ["Answer Card", "GuidePageAnswerSentence"] } },
      },
      label: "Guide Page (Deprecated — use Guide Page URL)",
      help: "Deprecated: use the \"Guide Page URL\" field instead. Retained so existing tiles keep working.",
      group: "Advanced",
    }),
    color: f.ref("theme-color", { select: { "500": true, "600": true, name: true }, help: "Select a color theme." }),
    primaryCategory: f.ref("category", { select: { name: true } }),
    secondaryCategory: f.ref("category", { select: { name: true } }),
  },
});
