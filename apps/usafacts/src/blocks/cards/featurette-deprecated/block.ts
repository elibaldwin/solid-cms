import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const featurette = component(deferred(() => import("./Featurette")), {
  name: "Featurette",
  label: "Featurette (Deprecated)",
  mode: "static",
  group: "Content",
  props: {
    title: f.text({ label: "Title", required: true }),
    subtitle: f.text({ label: "Subtitle", required: true }),
    image: f.image({ label: "Icon", required: true }),
    color: f.ref("theme-color", {
      select: { "500": true, "600": true },
      label: "Background color",
      help: "Select a color theme.",
      required: true,
    }),
    openInNewWindow: f.boolean({ default: false }),
    url: f.text({ address: true, label: "Path for linked page", required: true }),
    buttonText: f.text(),
  },
});
