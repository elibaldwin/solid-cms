import { f } from "@cms/core";
import { component } from "@cms/solid";
import { islands } from "../../../islands";
import { pickedChart } from "../../../schema/fields";

export const featuredVisualization = component(islands.FeaturedVisualization, {
  name: "FeaturedVisualization",
  label: "Featured Visualization",
  mode: "interactive",
  group: "Charts",
  props: {
    image: f.image({ label: "Visualization image", help: "Use transparent or white backgrounds" }),
    // IMP-9: not required, as live leads to the page picked below when there is no destination.
    url: f.text({ address: true, label: "Explore destination", help: "Where the component links when clicked. Leave it empty to link to the page picked below." }),
    buttonText: f.text({ label: "Button text", help: "Defaults to “Explore”.", default: "Explore" }),
    // IMP-9: not in live's registry, but its featured-visualization.tsx draws both above the visual.
    title: f.text({ label: "Title" }),
    description: f.multiline({ label: "Description" }),
    accessibleLabel: f.text({
      label: "Accessible description",
      help: "Required. Describes the visualization for screen readers — usually the same wording as the title above this component, e.g. “How hard is it to vote in your state?”. It names the link (“Explore: How hard is it to vote in your state?”) so it is never announced as just “Explore”.",
      required: true,
    }),
    analyticsTitle: f.text({
      label: "Analytics title",
      help: "Optional. Title reported with the visualization impression event in analytics. Defaults to the accessible description.",
    }),
    // LEGACY-3: what live's featured-visualization.tsx reads: the page it leads to when no address is set, and a chart drawn in place of the image.
    page: f.ref("article-page", { select: { path: true, title: true }, label: "Page", help: "Where it leads when no destination is set." }),
    // IMP-9: the chart is drawn live, and a Flourish chart's data address is read on the server as an answer page's is.
    chart: pickedChart({ label: "Chart", help: "A chart picked from the page, drawn live in place of the image." }),
  },
});
