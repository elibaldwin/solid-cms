import { f } from "@cms/core";
import { component } from "@cms/solid";
import { islands } from "../../../islands";

export const interactiveChartWrapper = component(islands.InteractiveChartWrapper, {
  name: "InteractiveChartWrapper",
  label: "Interactive Chart Wrapper",
  mode: "interactive",
  group: "Charts",
  props: {
    flourishIds: f.array(f.object({ id: f.text({ required: true }) }), {
      help: "Array of Flourish chart IDs to display in the story. When using the standard experience type, only the first Flourish chart is displayed.",
    }),
    experienceType: f.select(["standard", "picker", "paginated"], {
      help: "Choose the type of interactive chart experience you want to create.",
      default: "standard",
    }),
    title: f.text(),
    defaultPickerValue: f.text(),
    prePickerTitle: f.text({
      help: "Enter text you would like to show before the inline picker. Use Intl MessageFormat with {location} to add text logic for specific locations",
      showIf: { field: "experienceType", equals: "picker" },
    }),
    postPickerTitle: f.text({
      help: "Enter text you would like to show after the inline picker. Use Intl MessageFormat with {location} to add text logic for specific locations",
      showIf: { field: "experienceType", equals: "picker" },
    }),
    tooltipText: f.text({
      help: "Text to show on tooltip under the chart picker. It will not be shown again once dismissed",
      showIf: { field: "experienceType", equals: "picker" },
    }),
    subtitle: f.text(),
    paginatorItems: f.array(
      f.object({
        description: f.text({
          label: "Description",
          help: "The description of the paginator item. Will be displayed between the pagination buttons. If not provided, the item will have a blank description. Text will be capped at 3 lines ~180 characters",
        }),
      }),
      { label: "Paginator items descriptions", showIf: { field: "experienceType", equals: "paginated" } },
    ),
    chartText: f.richText({
      headings: [1, 2, 3, 4, 5, 6],
      colors: "palette",
      highlights: "highlight",
      sizes: "text",
      tables: true,
      indent: true,
    }),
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
    image: f.image(),
    width: f.select(["Normal", "Large", "Extra large", "Full page (8 columns)", "Full page (12 columns)"], {
      default: "Normal",
    }),
  },
  slots: { children: {} },
});
