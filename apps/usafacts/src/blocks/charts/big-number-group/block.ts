import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const bigNumberGroup = component(deferred(() => import("./BigNumberGroup")), {
  name: "BigNumberGroup",
  label: "Big Number Group",
  mode: "static",
  group: "Charts",
  props: {
    sources: f.array(
      f.object({
        agencyName: f.text({ required: true }),
        sourceName: f.text({ required: true }),
        sourceExplanation: f.text(),
        datasetName: f.text(),
        sourceDisplayUrl: f.text({ address: true, label: "Source URL" }),
        url: f.text({ address: true, label: "Agency URL (deprecated)", help: "Legacy field. Use Source URL for new content" }),
        urlDisplayText: f.text(),
        dateOfRetrieval: f.text(),
      }),
    ),
  },
  slots: { children: {} },
});
