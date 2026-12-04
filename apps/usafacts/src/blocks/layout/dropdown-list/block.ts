import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const accordionList = component(deferred(() => import("./AccordionList")), {
  name: "Accordion List",
  label: "Dropdown List",
  mode: "static",
  group: "Layout",
  props: {
    items: f.array(
      f.object({
        title: f.text({
          label: "Title",
          help: "The question or heading the row shows, open or closed.",
          required: true,
        }),
        content: f.richText({
          headings: [1, 2, 3, 4, 5, 6],
          colors: "palette",
          highlights: "highlight",
          sizes: "text",
          tables: true,
          indent: true,
          label: "Content",
          help: "What shows when the row is opened.",
          required: true,
        }),
      }),
      { required: true },
    ),
  },
});
