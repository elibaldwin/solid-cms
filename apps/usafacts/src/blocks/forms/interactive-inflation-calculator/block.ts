import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const interactiveInflationCalculator = component(deferred(() => import("./InflationCalculator")), {
  name: "Interactive Inflation Calculator",
  mode: "static",
  group: "Custom components",
  props: {
    title: f.text({ initial: "Inflation Calculator" }),
    submitButtonText: f.text({ label: "Button text", default: "Submit" }),
    // QUIET-4: the consumer price index by month, and the form's fields from the address, read with the page.
    series: f.query("gold-cpi-table", {
      select: { year: true, month: true, cpiValue: true },
      orderBy: { year: "asc", month: "asc" },
      limit: 3000,
      params: ["amount", "fromYear", "fromMonth", "toYear", "toMonth", "item"],
    }),
    // The items' prices in the month the calculation ends at, or in the latest months when the address doesn't say.
    endItems: f.query("item-cpi-table", {
      select: { name: true, year: true, month: true, cpi: true },
      where: { year: { url: "toYear" }, month: { url: "toMonth" } },
      orderBy: { year: "desc", month: "desc" },
      limit: 40,
    }),
    // The chosen item's price in the month it starts at; a tier matches nothing when no item is chosen.
    startItems: f.query("item-cpi-table", {
      select: { name: true, year: true, month: true, cpi: true },
      where: { year: { url: "fromYear" }, month: { url: "fromMonth" } },
      tiers: [{ name: { url: "item" } }],
      limit: 5,
    }),
  },
});
