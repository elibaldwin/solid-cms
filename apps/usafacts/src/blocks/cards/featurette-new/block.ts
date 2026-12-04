import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const featuretteV2 = component(deferred(() => import("./FeaturetteV2")), {
  name: "FeaturetteV2",
  label: "Featurette (New)",
  mode: "static",
  group: "Content",
  props: {
    title: f.text({ label: "Title", required: true }),
    subtitle: f.text({ label: "Subtitle", required: true }),
    image: f.image({ label: "Icon", required: true }),
    openInNewWindow: f.boolean({ default: false }),
    url: f.text({ address: true, label: "Path for linked page", required: true }),
    buttonText: f.text(),
  },
});
