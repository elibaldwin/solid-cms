import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const highlightQuote = component(deferred(() => import("./HighlightQuote")), {
  name: "HighlightQuote",
  label: "Highlight Quote",
  mode: "static",
  group: "Content",
  props: {
    quote: f.multiline({ help: "The quote text to display", required: true }),
    color: f.ref("theme-color", {
      select: { "500": true, "600": true, name: true },
      label: "Theme Color",
      help: "The panel's color. Leave it empty to use the article banner's theme.",
    }),
  },
});
