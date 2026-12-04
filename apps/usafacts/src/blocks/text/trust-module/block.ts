import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const trustModule = component(deferred(() => import("./TrustModule")), {
  name: "TrustModule",
  label: "Trust Module",
  mode: "static",
  group: "Layout",
  props: {
    heading: f.text({ label: "Heading", required: true, default: "Why you can trust USAFacts" }),
    description: f.richText({
      headings: [1, 2, 3, 4, 5, 6],
      colors: "palette",
      highlights: "highlight",
      sizes: "text",
      tables: true,
      indent: true,
      label: "Description",
      help: "Optional text shown under the heading",
    }),
    mode: f.select(["Expandable (accordion)", "Link cards"], {
      label: "Card behavior",
      help: "Expandable cards open to reveal their body; link cards navigate to a URL",
      required: true,
      default: "Expandable (accordion)",
    }),
    showStripe: f.boolean({
      label: "Show pink stripe",
      help: "Display a magenta bar on the left edge of every card",
      default: false,
    }),
    allowMultipleOpen: f.boolean({
      label: "Allow multiple open",
      help: "Let more than one card be expanded at the same time",
      default: false,
      showIf: { field: "mode", equals: "Expandable (accordion)" },
    }),
    firstCardOpen: f.boolean({
      label: "First card starts open",
      default: false,
      showIf: { field: "mode", equals: "Expandable (accordion)" },
    }),
    cards: f.array(
      f.object({
        title: f.text({ label: "Header text", required: true }),
        body: f.richText({
          headings: [1, 2, 3, 4, 5, 6],
          colors: "palette",
          highlights: "highlight",
          sizes: "text",
          tables: true,
          indent: true,
          label: "Body text",
          help: "Expandable mode only: content revealed when the card is opened",
        }),
        showCta: f.boolean({
          label: "Show CTA button",
          help: "Expandable mode only: show a button inside the expanded card",
          default: false,
        }),
        ctaText: f.text({ label: "CTA button text", help: "Expandable mode only" }),
        ctaUrl: f.text({ address: true, label: "CTA button URL", help: "Expandable mode only" }),
        ctaOpenInNewWindow: f.boolean({
          label: "Open CTA in new window",
          help: "Expandable mode only",
          default: false,
        }),
        linkUrl: f.text({ address: true, label: "Card link URL", help: "Link mode only: destination when the card is clicked" }),
        linkOpenInNewWindow: f.boolean({
          label: "Open card link in new window",
          help: "Link mode only",
          default: false,
        }),
      }),
      { label: "Cards", help: "Between 1 and 3 cards", required: true },
    ),
    learnMoreText: f.text({ label: "Learn more button text", help: "Leave empty to hide the button" }),
    learnMoreUrl: f.text({ address: true, label: "Learn more button URL", showIf: { field: "learnMoreText", set: true } }),
    learnMoreStyle: f.select(["Outline", "Fill"], {
      label: "Learn more button style",
      default: "Outline",
      showIf: { field: "learnMoreText", set: true },
    }),
    learnMorePlacement: f.select(["Under cards", "Under text"], {
      label: "Learn more button placement",
      default: "Under cards",
      showIf: { field: "learnMoreText", set: true },
    }),
    learnMoreOpenInNewWindow: f.boolean({
      label: "Open learn more in new window",
      default: false,
      showIf: { field: "learnMoreText", set: true },
    }),
  },
});
