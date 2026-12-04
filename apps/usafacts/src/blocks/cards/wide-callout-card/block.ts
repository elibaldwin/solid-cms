import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const wideCalloutCard = component(deferred(() => import("./WideCalloutCard")), {
  name: "Wide Callout Card",
  mode: "static",
  group: "Navigation",
  props: {
    buttonText: f.text(),
    buttonUrl: f.text({ address: true }),
    openInNewWindow: f.boolean(),
    text: f.text(),
  },
});
