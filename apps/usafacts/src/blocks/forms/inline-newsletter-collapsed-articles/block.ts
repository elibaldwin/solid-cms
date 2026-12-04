import { f } from "@cms/core";
import { component } from "@cms/solid";
import { islands } from "../../../islands";

export const inlineNewsletterCollapsed = component(islands.InlineNewsletterCollapsed, {
  name: "InlineNewsletterCollapsed",
  label: "Inline Newsletter Collapsed (articles)",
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
    variant: f.select(["Clear", "Fill", "Aside"], {
      help: "Variant to use for the newsletter",
      required: true,
      default: "Clear",
    }),
    title: f.text(),
    description: f.text(),
    toggleText: f.text({
      help: "Text to display when the newsletter is collapsed",
      default: "Subscribe for weekly, data-driven insights. No spin, just the facts.",
    }),
    greyBackground: f.boolean({
      label: "Grey background",
      help: "Toggle on for a grey background with medium padding and a small border radius. Toggle off for a white background.",
      default: false,
      showIf: { field: "variant", equals: "Fill" },
    }),
    modalTitle: f.text({
      help: "Title to display in the subscription modal (or on-page for Aside variant)",
      default: "Get weekly insights",
    }),
    modalDescription: f.text({
      help: "Description to display in the subscription modal (or on-page for Aside variant)",
      initial: "Subscribe for data-driven insights. No spin, just the facts.",
    }),
    subscribeDisclaimer: f.text({ help: "Disclaimer to display in the subscription modal" }),
    successMessage: f.text({
      help: "Success message to display after subscribing",
      default: "Thanks! You're signed up for our weekly newsletter.",
    }),
    listId: f.text({ help: "Klaviyo ListID required, defaults to flagship ID SDsay4", required: true }),
    analyticsTag: f.text({
      help: "Analytics tag to use for the newsletter",
      default: "aside_input",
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
