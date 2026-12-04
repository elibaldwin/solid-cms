import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const searchCard = component(deferred(() => import("./SearchCard")), {
  name: "SearchCard",
  label: "Search Card",
  mode: "static",
  group: "Content",
  props: {
    heading: f.text({
      label: "Heading",
      help: "Heading shown above the search bar",
      default: "Find the data you need for your work",
    }),
    description: f.text({ label: "Description", help: "Optional supporting line under the heading" }),
    example1: f.text({
      label: "Search example 1",
      help: "First example query cycled through the search bar",
      default: "How much does the federal government spend?",
    }),
    example2: f.text({
      label: "Search example 2",
      help: "Second example query cycled through the search bar",
      default: "New Jersey minimum wage",
    }),
    example3: f.text({
      label: "Search example 3",
      help: "Third example query cycled through the search bar",
      default: "US population by state",
    }),
  },
});
