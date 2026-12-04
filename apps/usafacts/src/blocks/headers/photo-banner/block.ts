import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const photoBanner = component(deferred(() => import("./PhotoBanner")), {
  name: "PhotoBanner",
  mode: "static",
  group: "Layout",
  props: {
    title: f.richText({
      headings: [1, 2, 3, 4, 5, 6],
      colors: "palette",
      highlights: "highlight",
      sizes: "text",
      tables: true,
      indent: true,
      required: true,
    }),
    description: f.multiline(),
    code: f.text({
      help: "HTML or embed snippet (e.g. embedded form). Shown below the description. Scripts are executed on the client.",
    }),
    priorityLoading: f.boolean({
      help: "Whether to load the image with priority. Set this to true if this banner is the first one on the page.",
      default: false,
    }),
    image: f.image({ help: "Background image for the banner" }),
    variant: f.select(["center", "stripe"], { required: true, default: "center" }),
    links: f.array(
      f.object({
        linkText: f.text({ help: "Text for the link button", required: true }),
        linkUrl: f.text({ address: true, required: true }),
        openInNewWindow: f.boolean({ default: false }),
      }),
    ),
    // LEGACY-2: a button under the banner that moves to a part of the page.
    showJumpLink: f.boolean({ label: "Show jump button", group: "Jump button" }),
    jumpLinkText: f.text({ label: "Button text", group: "Jump button", showIf: { field: "showJumpLink", equals: true } }),
    jumpLinkAnchorId: f.text({ label: "Anchor", help: "The id of the part of the page the button moves to, without the #.", group: "Jump button", showIf: { field: "showJumpLink", equals: true } }),
  },
});
