import { f } from "@cms/core";
import { component } from "@cms/solid";
import { islands } from "../../../islands";

export const inlineNewsletterHighlight = component(islands.InlineNewsletterHighlight, {
  name: "InlineNewsletterHighlight",
  label: "Inline Newsletter Highlight",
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
    title: f.text({ initial: "Sign up for our public policy newsletter", placeholder: "Our government is complex. Our data doesn’t have to be." }),
    subscribeText: f.text({
      label: "Description",
      help: "Description to display below the title",
      default: "Subscribe for weekly, data-driven insights. No spin, just the facts.",
    }),
    topSpacing: f.boolean({ default: true }),
    bottomSpacing: f.boolean({ default: true }),
    hideGraphShape: f.boolean({ label: "Hide the swoosh", default: false }),
    successMessage: f.text({
      help: "Success message to display after subscribing",
      default: "Thanks! You're signed up for our weekly newsletter.",
    }),
    listId: f.text({ help: "Klaviyo ListID required, defaults to flagship ID SDsay4" }),
    analyticsTag: f.text({
      help: "Analytics tag to use for the newsletter",
      default: "highlight",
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
