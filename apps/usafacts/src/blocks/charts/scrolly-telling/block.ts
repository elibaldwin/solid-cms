import { f } from "@cms/core";
import { component } from "@cms/solid";
import { islands } from "../../../islands";

export const scrollyTelling = component(islands.ScrollyTelling, {
  name: "ScrollyTelling",
  label: "Scrolly Telling",
  mode: "interactive",
  group: "Charts",
  props: {
    steps: f.array(
      f.object({
        title: f.text(),
        body: f.richText({
          headings: [1, 2, 3, 4, 5, 6],
          colors: "palette",
          highlights: "highlight",
          sizes: "text",
          tables: true,
          indent: true,
          required: true,
        }),
        flourishId: f.text({ label: "Flourish ID", help: "The Flourish visualisation this step shows. Leave it empty to keep the previous step's chart." }),
      }),
    ),
  },
});
