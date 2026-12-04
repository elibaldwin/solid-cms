import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const sourcesOnFooter = component(deferred(() => import("./SourcesOnFooter")), {
  name: "SourcesOnFooter",
  mode: "static",
  group: "Layout",
  props: {
    agencies: f.array(
      f.object({
        logo: f.image(),
        name: f.text({ required: true }),
        builderSourceNames: f.array(f.object({ sourceName: f.text() }), { label: "Source names" }),
      }),
    ),
    description: f.text({
      help: "Description of the sources and methodology used to create the page",
      default: "All of the data on the page was sourced directly from government agencies. The analysis and final review was performed by USAFacts. Findings were summarized with the help of AI.",
    }),
  },
});
