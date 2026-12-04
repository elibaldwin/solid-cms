import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const chartCard = component(deferred(() => import("./ChartCard")), {
  name: "ChartCard",
  mode: "static",
  group: "Not registered",
  props: {
    chartExplanationTriggerText: f.text(),
    headingLevel: f.text(),
    shouldHideAiDisclaimer: f.boolean(),
    sources: f.json(),
    subtitle: f.text(),
    title: f.text(),
  },
  slots: { children: {} },
});
