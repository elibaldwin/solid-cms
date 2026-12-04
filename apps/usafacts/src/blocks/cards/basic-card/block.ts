import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const basicCard = component(deferred(() => import("./BasicCard")), {
  name: "BasicCard",
  mode: "static",
  group: "Content",
  props: {
    type: f.select(["Number", "NumberLarge", "Large", "Stripe", "Small", "Highlighted", "Colorful", "Prompt"]),
    title: f.richText({
      headings: [1, 2, 3, 4, 5, 6],
      colors: "palette",
      highlights: "highlight",
      sizes: "text",
      tables: true,
      indent: true,
      required: true,
    }),
    eyebrow: f.text({ showIf: { field: "type", equals: "Colorful" } }),
    detail: f.text({ showIf: { field: "type", equals: "Colorful" } }),
    url: f.text({ address: true }),
    prompt: f.multiline({ showIf: { field: "type", equals: "Prompt" } }),
    copyButtonText: f.text({ default: "Copy prompt", showIf: { field: "type", equals: "Prompt" } }),
    ctaText: f.text({
      label: "Claude button text",
      default: "Add USAFacts to Claude",
      showIf: { field: "type", equals: "Prompt" },
    }),
    ctaUrl: f.text({ address: true,
      label: "Claude button URL",
      help: "Opens in a new tab",
      default: "https://claude.ai/directory/connectors/usafacts-connector",
      showIf: { field: "type", equals: "Prompt" },
    }),
    buttonText: f.text({
      help: "Shown on a button at the bottom of the card when a URL is set",
      initial: "Read more",
      placeholder: "Read more",
      showIf: { field: "type", in: ["Stripe", "NumberLarge"] },
    }),
    showButton: f.boolean({ label: "Show button", showIf: { field: "type", equals: "NumberLarge" } }),
    buttonUrl: f.text({ address: true, label: "Button URL", showIf: { field: "type", equals: "NumberLarge" } }),
    description: f.richText({
      headings: [1, 2, 3, 4, 5, 6],
      colors: "palette",
      highlights: "highlight",
      sizes: "text",
      tables: true,
      indent: true,
    }),
    image: f.image({ showIf: { field: "type", in: ["Large", "Small", "Colorful"] } }),
    color: f.select(["Indigo", "Green", "Yellow", "Blue", "Olive", "Purple"], {
      showIf: { field: "type", equals: "Colorful" },
    }),
    localized: f.boolean({
      help: "Display local data available flag",
      default: false,
      showIf: { field: "type", equals: "Small" },
    }),
    number: f.text(),
    numberColor: f.select(["Purple 500", "Indigo 500", "Green 500", "Blue 700", "Lavender 700", "Magenta 500"], { help: "Select a color for the number", showIf: { field: "type", equals: "NumberLarge" } }),
    arrowAlignment: f.select(["left", "right"], { default: "right", showIf: { field: "type", in: ["Small", "Large"] } }),
    openInNewWindow: f.boolean({ default: false }),
    // LEGACY-3: the words of the description marked as a highlight, on a highlighted card (live's basic-card.tsx).
    highlightedText: f.text({ label: "Highlighted words", help: "Words of the description to highlight. The first place they appear is marked.", showIf: { field: "type", equals: "Highlighted" } }),
  },
});
