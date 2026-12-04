import { f } from "@cms/core";
import { component } from "@cms/solid";
import { islands } from "../../../islands";

export const swooshyHeader = component(islands.SwooshyHeader, {
  name: "SwooshyHeader",
  mode: "interactive",
  group: "Custom components",
  props: {
    title: f.text({ required: true }),
    subheading: f.text(),
    icon: f.image(),
    showSubscribeForm: f.boolean({ help: "Show the newsletter subscribe form below the header.", default: true }),
    NewsLetterCards: f.array(f.object({ title: f.text(), description: f.text(), listId: f.text() }), {
      help: "Cards to display in the header",
    }),
    listId: f.text({
      help: "Klaviyo ListID required, defaults to flagship ID SDsay4",
      default: "SDsay4",
      showIf: { field: "showSubscribeForm", set: true },
    }),
    successMessage: f.text({
      help: "Success message to display after subscribing",
      default: "Thanks! You're signed up for our weekly newsletter.",
    }),
    analyticsTag: f.text({
      help: "Analytics tag to use for the newsletter",
      default: "swooshy_header",
      group: "Advanced",
    }),
    klaviyoBrandCampaign: f.text({
      help: "Optional. Sets Klaviyo profile property brand_campaign for this block.",
      group: "Advanced",
    }),
    enableUrbanLegend: f.boolean({
      label: "Enable Urban Legend",
      help: "Enable Urban Legend conversion tracking",
      default: false,
      group: "Advanced",
    }),
  },
});
