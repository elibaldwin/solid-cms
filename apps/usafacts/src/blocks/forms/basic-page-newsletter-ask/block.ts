import { f } from "@cms/core";
import { component } from "@cms/solid";
import { islands } from "../../../islands";

export const basicPageNewsletterAsk = component(islands.BasicPageNewsletterAsk, {
  name: "BasicPageNewsletterAsk",
  label: "Basic Page Newsletter Ask",
  mode: "interactive",
  group: "Newsletter",
  props: {
    variant: f.select(["Tall", "Short", "Collapsed"], { required: true, default: "Tall" }),
    title: f.text({
      help: "Short variant: 40 characters or fewer.",
      default: "Our government is complex. Our data doesn’t have to be.",
    }),
    description: f.text({
      help: "Short variant: 50 characters or fewer.",
      default: "Subscribe to our weekly newsletter to get data-backed answers to today’s most debated issues.",
    }),
    toggleText: f.text({
      label: "Text",
      help: "Text that opens the subscription modal when clicked",
      default: "Subscribe to get unbiased, data-driven insights sent to your inbox weekly.",
      showIf: { field: "variant", equals: "Collapsed" },
    }),
    modalTitle: f.text({
      help: "Title to display in the subscription modal",
      default: "Get weekly insights",
      showIf: { field: "variant", equals: "Collapsed" },
    }),
    modalDescription: f.text({
      help: "Description to display in the subscription modal",
      default: "Subscribe for data-driven insights. No spin, just the facts.",
      showIf: { field: "variant", equals: "Collapsed" },
    }),
    subscribeDisclaimer: f.text({
      help: "Disclaimer to display in the subscription modal",
      showIf: { field: "variant", equals: "Collapsed" },
    }),
    greyBackground: f.boolean({
      label: "Grey background",
      help: "Toggle on for a grey background with medium padding and a small border radius. Toggle off for a white background.",
      default: false,
      showIf: { field: "variant", equals: "Collapsed" },
    }),
    topSpacing: f.boolean({ default: true, showIf: { field: "variant", equals: "Tall" } }),
    bottomSpacing: f.boolean({ default: true, showIf: { field: "variant", equals: "Tall" } }),
    hideGraphShape: f.boolean({ label: "Hide the swoosh", default: false, showIf: { field: "variant", equals: "Tall" } }),
    topHairline: f.boolean({ label: "Top hairline", default: false, showIf: { field: "variant", equals: "Short" } }),
    bottomHairline: f.boolean({
      label: "Bottom hairline",
      default: false,
      showIf: { field: "variant", equals: "Short" },
    }),
    bottomPadding: f.boolean({
      label: "Bottom padding?",
      help: "Adds space below the newsletter signup.",
      default: true,
      showIf: { field: "variant", equals: "Short" },
    }),
    successMessage: f.text({
      help: "Success message to display after subscribing",
      default: "Thanks! You're signed up for our weekly newsletter.",
    }),
    listId: f.text({ help: "Klaviyo ListID required, defaults to flagship ID SDsay4", required: true }),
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
