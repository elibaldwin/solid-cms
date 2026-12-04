import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const howWeCanHelp = component(deferred(() => import("./HowWeCanHelp")), {
  name: "HowWeCanHelp",
  label: "How We Can Help",
  mode: "static",
  group: "Layout",
  props: {
    label: f.text({ label: "Title", required: true, default: "How we can help" }),
    groups: f.array(
      f.object({
        label: f.text({
          label: "Option label",
          help: "Label shown on the selectable option for this group",
          required: true,
          default: "Group",
        }),
        color: f.select(["Indigo", "Green", "Yellow", "Blue", "Olive", "Purple"], {
          label: "Options box color",
          help: "Brand color used for the options box while this group is selected",
          default: "Indigo",
        }),
        cards: f.array(
          f.object({
            kind: f.select(["Basic", "Search"], {
              label: "Card type",
              help: "Basic card, or Search card (highlights site search with rotating example queries)",
              default: "Basic",
            }),
            heading: f.text({
              label: "Heading",
              help: "Heading shown above the search bar",
              default: "Find the data you need for your work",
              showIf: { field: "kind", equals: "Search" },
            }),
            searchDescription: f.text({
              label: "Description",
              help: "Optional supporting line under the heading",
              showIf: { field: "kind", equals: "Search" },
            }),
            example1: f.text({
              label: "Search example 1",
              help: "First example query cycled through the search bar",
              default: "How much does the federal government spend?",
              showIf: { field: "kind", equals: "Search" },
            }),
            example2: f.text({
              label: "Search example 2",
              help: "Second example query cycled through the search bar",
              default: "New Jersey minimum wage",
              showIf: { field: "kind", equals: "Search" },
            }),
            example3: f.text({
              label: "Search example 3",
              help: "Third example query cycled through the search bar",
              default: "US population by state",
              showIf: { field: "kind", equals: "Search" },
            }),
            type: f.select(["Number", "NumberLarge", "Large", "Stripe", "Small", "Highlighted", "Colorful", "Prompt"], {
              label: "Type",
              help: "Visual style of the basic card",
              default: "Large",
              showIf: { field: "kind", equals: "Basic" },
            }),
            title: f.richText({
              headings: [1, 2, 3, 4, 5, 6],
              colors: "palette",
              highlights: "highlight",
              sizes: "text",
              tables: true,
              indent: true,
              label: "Title",
              required: true,
              showIf: { field: "kind", equals: "Basic" },
            }),
            description: f.richText({
              headings: [1, 2, 3, 4, 5, 6],
              colors: "palette",
              highlights: "highlight",
              sizes: "text",
              tables: true,
              indent: true,
              label: "Description",
            }),
            url: f.text({ address: true, label: "Link URL", showIf: { field: "kind", equals: "Basic" } }),
            image: f.image({ label: "Image" }),
            localized: f.boolean({ label: "Localized", help: "Display local data available flag", default: false }),
            number: f.text({ label: "Number" }),
            numberColor: f.select(["Purple 500", "Indigo 500", "Green 500", "Blue 700", "Lavender 700"], { label: "Number color", help: "Select a color for the number" }),
            arrowAlignment: f.select(["left", "right"], { label: "Arrow alignment", default: "right" }),
            openInNewWindow: f.boolean({
              label: "Open link in new window",
              default: false,
              showIf: { field: "kind", equals: "Basic" },
            }),
          }),
          { label: "Cards", help: "Cards shown when this group is selected (up to 3); drag items to reorder" },
        ),
      }),
      {
        label: "Groups",
        help: "Up to 3 selectable groups of cards. The first group is selected on page load; drag items to reorder.",
      },
    ),
  },
});
