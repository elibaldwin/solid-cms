import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const chartWrapper = component(deferred(() => import("./ChartWrapper")), {
  name: "Chart wrapper",
  label: "Chart Wrapper",
  mode: "static",
  group: "Charts",
  props: {
    title: f.text(),
    subtitle: f.text(),
    chartText: f.richText({
      headings: [1, 2, 3, 4, 5, 6],
      colors: "palette",
      highlights: "highlight",
      sizes: "text",
      tables: true,
      indent: true,
    }),
    chartExplanationTriggerText: f.text({
      label: "Chart Text Custom Trigger",
      help: "Custom text to use for the link that opens the chart text modal. If empty, the default text “This chart described” will be used.",
      default: "This chart described",
    }),
    // Builder's editor default was true, but a stored chart without the value shows the line live: no default here.
    shouldHideAiDisclaimer: f.boolean({ label: "Hide AI banner" }),
    footnote: f.text(),
    headingLevel: f.select(["h2", "h3"], { default: "h2" }),
    sources: f.array(
      f.object({
        agencyName: f.text({ required: true }),
        sourceName: f.text(),
        sourceExplanation: f.text(),
        datasetName: f.text(),
        sourceDisplayUrl: f.text({ address: true, label: "Source URL" }),
        url: f.text({ address: true, label: "Agency URL (deprecated)", help: "Legacy field. Use Source URL for new content" }),
        urlDisplayText: f.text(),
        dateOfRetrieval: f.text(),
      }),
    ),
    sourcesCSV: f.file({
      accept: "text/csv",
      label: "Sources (CSV)",
      help: "CSV of sources. First row must be a header row with field names (agencyName, sourceName, sourceExplanation, datasetName, agencyDisplayUrl, sourceDisplayUrl, urlDisplayText, dateOfRetrieval). Merged with the Sources list above.",
    }),
    csv: f.file({ accept: "text/csv" }),
    image: f.image(),
    width: f.select(["Normal", "Large", "Extra large", "Full page (8 columns)", "Full page (12 columns)"], {
      default: "Normal",
    }),
    PCMEntry: f.array(
      f.object({
        CTAButtonLabel: f.text(),
        prompt: f.text({
          help: "The full question string sent to PCM on click. It is structured in a templated way to indicate what we will need to query the user for. For example [state] or [county] can be added in brackets",
        }),
      }),
      { help: "Include a PCM entry point on this chart.", group: "Advanced" },
    ),
    // LEGACY-2: what live's page head and its "This chart described" read (head.ts, ChartWrapper.tsx).
    shareImage: f.image({ label: "Share image", help: "Shown where the page is shared, when this is the page's first chart. The chart's own image is used when this is empty.", group: "Sharing" }),
    chartDefinition: f.object({ header: f.text({ label: "Heading" }), text: f.multiline({ label: "Text" }) }, { label: "What the chart is", help: "A heading and a short text shown in “This chart described”.", group: "Description" }),
  },
  slots: { children: {} },
});
