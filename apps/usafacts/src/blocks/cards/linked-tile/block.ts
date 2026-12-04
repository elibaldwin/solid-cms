import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const linkedTile = component(deferred(() => import("./LinkedTile")), {
  name: "LinkedTile",
  label: "Linked Tile",
  mode: "static",
  group: "Navigation",
  props: {
    title: f.text({ label: "Title", default: "Title" }),
    description: f.text({ label: "Description", default: "Description" }),
    url: f.text({ address: true, label: "URL", default: "/" }),
  },
  slots: { children: {} },
});
