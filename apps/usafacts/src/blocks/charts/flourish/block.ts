import { f } from "@cms/core";
import { component } from "@cms/solid";
import { islands } from "../../../islands";

export const flourish = component(islands.Flourish, {
  name: "Flourish",
  mode: "interactive",
  group: "Charts",
  props: {
    idInput: f.number({ label: "Flourish ID", help: "The number in the chart's address on Flourish.", required: true }),
    skeletonHeight: f.object(
      {
        mobile: f.text({
          help: "Height for mobile breakpoint (px, pt, in, vw, vh, em, rem...). If no unit specified, it will default to px. Percentage units require the parent element to have a fixed height.",
          default: "400px",
        }),
        tablet: f.text({
          help: "Height for tablet breakpoint (px, pt, in, vw, vh, em, rem...). If no unit specified, it will default to px. Percentage units require the parent element to have a fixed height.",
          default: "400px",
        }),
        desktop: f.text({
          help: "Height for desktop breakpoint (px, pt, in, vw, vh, em, rem...). If no unit specified, it will default to px. Percentage units require the parent element to have a fixed height.",
          default: "575px",
        }),
      },
      {
        help: "The height of the skeleton loader on each breakpoint. When setting 'auto' sizing on flourish, the skeleton loader will most likely be 400px on mobile, 400px on tablet, and 575px on desktop.",
      },
    ),
    lazyLoad: f.boolean({
      label: "Wait until it scrolls into view",
      help: "Not used here: every chart starts with the page, as on the live site.",
      default: false,
    }),
  },
});
