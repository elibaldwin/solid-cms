import { f } from "@cms/core";
import { component } from "@cms/solid";
import { islands } from "../../../islands";

export const basicInlineNewsletter = component(islands.BasicInlineNewsletter, {
  name: "BasicInlineNewsletter",
  label: "Basic Inline Newsletter",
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
    title: f.text({
      label: "Title",
      help: "Recommended: 40 characters or fewer.",
      default: "Our government is complex. Our data doesn’t have to be.",
    }),
    description: f.text({
      label: "Description",
      help: "Recommended: 50 characters or fewer.",
      default: "Lorem ipsum dolor sit amet",
    }),
    topHairline: f.boolean({ label: "Top hairline", default: false }),
    bottomHairline: f.boolean({ label: "Bottom hairline", default: false }),
    bottomPadding: f.boolean({
      label: "Bottom padding?",
      help: "Adds space below the newsletter signup.",
      default: true,
    }),
    successMessage: f.text({
      help: "Success message to display after subscribing",
      default: "Thanks! You're signed up for our weekly newsletter.",
    }),
    listId: f.text({ help: "Klaviyo ListID required, defaults to flagship ID SDsay4", required: true }),
    analyticsTag: f.text({ help: "Analytics tag to use for the newsletter", default: "basic", group: "Advanced" }),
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
