import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const peakabooCollapse = component(deferred(() => import("./PeakabooCollapse")), {
  name: "PeakabooCollapse",
  label: "Peakaboo collapse",
  mode: "static",
  group: "Layout",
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
    contentModalId: f.text({
      label: "Content modal id",
      help: "The modal id of the Sheet that Show more opens on a phone.",
    }),
  },
});
