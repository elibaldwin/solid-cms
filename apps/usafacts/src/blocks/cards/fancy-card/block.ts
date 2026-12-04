import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const fancyCard = component(deferred(() => import("./FancyCard")), {
  name: "FancyCard",
  mode: "static",
  group: "Content",
  props: {
    title: f.text({ help: "Aim to use less than 50 characters", required: true }),
    url: f.text({ address: true,
      help: "PCM variant will default to use the title as a question PCM. If providing a custom URL and using the PCM variant, include \"ask\" in the URL (e.g., ask.usafacts.org)",
    }),
    preheader: f.array(f.text()),
    description: f.text({ help: "Aim to use under 125 characters" }),
    buttonText: f.text(),
    icon: f.image({
      help: "An icon to display in the card. ℹ️ Please use a white icon when the Dark Magenta color is selected.",
    }),
    desktopCardImage: f.image({
      help: "A desktop ratio 900 × 600 image to display across the top of the card. Can not be used in combination with the icon",
    }),
    mobileCardImage: f.image({
      help: "A mobile ratio 700 × 480 image to display across the top of the card. Can not be used in combination with the icon",
    }),
    color: f.select(["Indigo", "Purple", "Green", "Lavender", "Blue", "Yellow", "Magenta"], { help: "Use Dark Magenta for Viz Lab only" }),
    variant: f.select(["default", "PCM"], { default: "default" }),
    customAnalyticsEvent: f.text({
      help: "An optional custom analytics event to track interactions with this card.",
    }),
  },
});
