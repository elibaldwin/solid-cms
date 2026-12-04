import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";
import { pickedChart } from "../../../schema/fields";

export const spotlightArticle = component(deferred(() => import("./SpotlightArticle")), {
  name: "SpotlightArticle",
  label: "Spotlight Article",
  mode: "static",
  group: "Content",
  props: {
    // SPOT-3: an article, or an answer, as live's cards spotlight either. An answer has no description of its own: the
    // import fills the card's from the copy Builder kept with the reference.
    page: f.refAny(["article-page", "answer-page"], { select: { "article-page": { title: true, path: true, description: true }, "answer-page": { title: true, path: true } } }),
    chart: pickedChart({ label: "Chart from page", help: "A chart picked from the selected page, drawn in the card. It can't be clicked." }),
    title: f.text({ label: "Title override", help: "Optional. Defaults to the selected page’s title." }),
    description: f.multiline({
      label: "Description",
      help: "Auto-fills from the page — the article excerpt, or an answer page’s first paragraph. Enter text here to override it.",
    }),
    chartTitle: f.multiline({
      label: "Chart caption",
      help: "Caption shown above the chart. For answer pages, use the scaled value sentence.",
    }),
    chartImage: f.image({
      label: "Chart image (fallback)",
      help: "Optional static chart image with a transparent background. Used when no chart is picked from the page.",
    }),
  },
});
