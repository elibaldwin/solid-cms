import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const callout = component(deferred(() => import("./Callout")), {
  name: "Callout",
  mode: "static",
  group: "Navigation",
  props: {
    variant: f.select(["default", "aside"], { default: "default" }),
    title: f.text(),
    preheading: f.text(),
    description: f.multiline(),
    // Names the callout its picker may draw candidates as; the picker shows its table for now (CHOOSE-3).
    articlePage: f.ref("article-page", { select: { title: true, path: true }, preview: { component: "Callout", prop: "articlePage" } }),
    url: f.text({ address: true, label: "Path for linked page (manual override)" }),
    openInNewWindow: f.boolean({ default: false }),
    button: f.boolean({ default: true }),
  },
});
