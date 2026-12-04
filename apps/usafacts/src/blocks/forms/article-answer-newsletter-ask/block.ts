import { f } from "@cms/core";
import { component } from "@cms/solid";
import { islands } from "../../../islands";

export const articleNewsletterAsk = component(islands.ArticleNewsletterAsk, {
  name: "ArticleNewsletterAsk",
  label: "Article/Answer Newsletter Ask",
  mode: "interactive",
  group: "Newsletter",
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
    variant: f.select(["Inline", "Aside"], {
      help: "Inline interrupts the body text; Aside sits in the right-hand column.",
      required: true,
      default: "Inline",
    }),
    title: f.text({ help: "Recommended: 40 characters or fewer.", default: "Get weekly insights" }),
    description: f.text({
      help: "Recommended: 50 characters or fewer.",
      default: "Subscribe for data-driven insights. No spin, just the facts.",
    }),
    successMessage: f.text({
      help: "Success message to display after subscribing",
      default: "Thanks! You're signed up for our weekly newsletter.",
    }),
    listId: f.text({ help: "Klaviyo ListID required, defaults to flagship ID SDsay4" }),
    analyticsTag: f.text({
      help: "Analytics tag to use for the newsletter. Leave blank to use the default for the selected variant.",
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
