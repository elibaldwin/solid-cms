import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const gridItem = component(deferred(() => import("./GridItem")), {
  name: "GridItem",
  label: "Grid Item",
  mode: "static",
  group: "Layout",
  props: {
    mobile: f.object(
      {
        row: f.text({
          label: "Row span",
          help: "The rows it takes, such as \"1 / 3\". Leave it empty to follow the item before it.",
          group: "Advanced",
        }),
        col: f.text({ label: "Column span", default: "1 / -1" }),
      },
      {
        label: "Mobile Position",
        help: "Click start and end columns to set the grid item position, defaults to full width",
      },
    ),
    tablet: f.object(
      {
        row: f.text({
          label: "Row span",
          help: "The rows it takes, such as \"1 / 3\". Leave it empty to follow the item before it.",
          group: "Advanced",
        }),
        col: f.text({ label: "Column span", default: "1 / -1" }),
      },
      {
        label: "Tablet Position",
        help: "Click start and end columns to set the grid item position, defaults to full width",
      },
    ),
    desktop: f.object(
      {
        row: f.text({
          label: "Row span",
          help: "The rows it takes, such as \"1 / 3\". Leave it empty to follow the item before it.",
          group: "Advanced",
        }),
        col: f.text({ label: "Column span", default: "1 / -1" }),
      },
      {
        label: "Desktop Position",
        help: "Click start and end columns to set the grid item position, defaults to full width",
      },
    ),
    as: f.select(["div", "section", "article", "aside", "hr"], { label: "Element Type", default: "div", group: "Advanced" }),
  },
  slots: { children: {} },
});
