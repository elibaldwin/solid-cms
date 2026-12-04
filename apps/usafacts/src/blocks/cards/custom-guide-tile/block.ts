import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const customGuideTile = component(deferred(() => import("./CustomGuideTile")), {
  name: "CustomGuideTile",
  label: "Custom Guide Tile",
  mode: "static",
  group: "Navigation",
  props: {
    size: f.select(["1/3", "2/3", "3/3"], {
      help: "How wide the tile is on a wide screen: 1/3, 2/3 or 3/3 of the row.",
      default: "1/3",
    }),
    variant: f.select(["filled", "outline"], {
      help: "filled for a tile in its color, outline for a grey tile with a border in it.",
      default: "filled",
    }),
    title: f.text(),
    description: f.multiline({ help: "Shown on a tile two thirds wide or wider." }),
    color: f.ref("theme-color", { select: { "500": true, "600": true, name: true }, help: "The tile's color." }),
    primaryCategory: f.ref("category", { select: { name: true } }),
    secondaryCategory: f.ref("category", { select: { name: true } }),
    url: f.text({ address: true, label: "Path for linked page" }),
    image: f.image(),
    articleCount: f.number({ help: "The number of articles linked to this guide.", default: 0 }),
    openInNewWindow: f.boolean({ default: false }),
    buttonText: f.text(),
  },
});
