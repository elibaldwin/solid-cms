import { f } from "@cms/core";
import { component } from "@cms/solid";
import { islands } from "../../../islands";

export const inlineNewsletter = component(islands.InlineNewsletter, {
  name: "InlineNewsletter",
  label: "Inline Newsletter",
  mode: "interactive",
  group: "Hidden in Builder",
  props: {
    emailList: f.object(
      {
        listKey: f.text(),
        reference: f.ref("newsletter-configuration", {
          select: { title: true, description: true, confirmationMessage: true, klaviyoIdForThatEmailList: true },
        }),
      },
      // One choice among the newsletter configurations, which stores it and copies its list key (INPUT-6).
      { label: "Newsletter list", pick: { ref: "reference", copy: { listKey: "listKey" } } },
    ),
    title: f.text({ help: "Title to display in the newsletter. Recommended: 40 characters or fewer." }),
    description: f.text({ help: "Description to display in the newsletter. Recommended: 50 characters or fewer." }),
    successMessage: f.text({
      help: "Success message to display after subscribing",
      default: "Thanks! You're signed up for our weekly newsletter.",
    }),
    listId: f.text({ help: "Klaviyo ListID required, defaults to flagship ID SDsay4" }),
    analyticsTag: f.text({
      help: "Analytics tag to use for the newsletter",
      default: "inline_input",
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
