import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const articleListing = component(deferred(() => import("./ArticleListing")), {
  name: "ArticleListing",
  label: "Article Listing",
  mode: "static",
  group: "Navigation",
  props: {
    title: f.text(),
    subtitle: f.text(),
    date: f.datetime(),
    url: f.text({ address: true }),
    openLinkInNewTab: f.boolean({ default: false }),
  },
});
