import { f, type RichTextStyleOptions } from "@cms/core";
import { component, deferred } from "@cms/solid";
import { AppWindow, CodeXml, Columns3, FormInput, Grid3x3, Heading as HeadingIcon, Image as ImageIcon, LayoutList, Minus, MousePointerClick, MoveVertical, Pilcrow, Square, TextQuote, Video as VideoIcon } from "lucide";

export { EMBED_PROVIDERS, embedSrc, type EmbedProvider } from "./embed";
import { rawHtmlPolicy, type RawHtmlHosts } from "./rawHtml";
export { sanitizeHtml, type RawHtmlHosts } from "./rawHtml";

const SHAPES = ["original", "16:9", "4:3", "3:2", "1:1", "3:4", "9:16"] as const;
const FRAME_SHAPES = ["16:9", "4:3", "1:1", "9:16", "21:9"] as const;

/**
 * Generic building blocks, as ordinary registered components: a host puts the ones it wants in its config and
 * links `@cms/blocks/styles.css`. They have no look of their own beyond layout: color, type and spacing come from the
 * site's tokens through the style editor. Gaps and sizes are chosen from the "spacing" token group.
 */
export function starterBlocks(
  options: {
    /** The components that may be embedded in the RichText block's text. */
    richTextEmbeds?: readonly string[];
    /** What the RichText block's text may use besides the basics: heading levels, token groups, tables, indents (RT-1, RT-4, RT-6). */
    richText?: RichTextStyleOptions;
    /** The Image block takes an address on another host as well as a library asset (MEDIA-1), as imported content needs. */
    remoteImages?: boolean;
  } = {},
) {
  return {
    Box: component(
      deferred(() => import("./components/Box")),
      {
        name: "Box",
        mode: "static",
        group: "Layout",
        icon: Square,
        props: { to: f.link({ label: "Link", help: "The whole box goes there." }) },
        elements: ["div", "section", "article", "aside", "header", "footer", "nav"],
        slots: { children: {} },
      },
    ),
    Stack: component(
      deferred(() => import("./components/Stack")),
      {
        name: "Stack",
        mode: "static",
        group: "Layout",
        icon: LayoutList,
        props: {
          direction: f.select(["column", "row"], { default: "column" }),
          gap: f.token("spacing"),
          align: f.select(["stretch", "start", "center", "end"], { default: "stretch" }),
          wrap: f.boolean({ default: false, help: "Allow items to wrap onto multiple lines." }),
        },
        slots: { children: {} },
      },
    ),
    Columns: component(
      deferred(() => import("./components/Columns")),
      {
        name: "Columns",
        mode: "static",
        group: "Layout",
        icon: Columns3,
        props: {
          columns: f.number({ default: 2, help: "Maximum number of columns." }),
          minWidth: f.text({ label: "Narrowest column", default: "14rem" }),
          gap: f.token("spacing"),
          space: f.number({ label: "Space between columns", help: "In pixels. Used when no gap is chosen." }),
          widths: f.array(f.number(), { label: "Column widths", help: "Each column's share of the row, in percent, in order. Leave empty for equal columns." }),
          stackAt: f.select(["tablet", "mobile", "never"], { label: "Stack the columns", help: "Below which screen the columns go one under another, when they have widths.", default: "tablet" }),
        },
        slots: { children: {} },
      },
    ),
    Grid: component(
      deferred(() => import("./components/Grid")),
      { name: "Grid", mode: "static", group: "Layout", icon: Grid3x3, props: { columns: f.number({ default: 3 }), gap: f.token("spacing") }, slots: { children: {} } },
    ),
    Spacer: component(
      deferred(() => import("./components/Spacer")),
      { name: "Spacer", mode: "static", group: "Layout", icon: MoveVertical, props: { size: f.token("spacing") }, styleSections: ["size", "visibility"] },
    ),
    Divider: component(
      deferred(() => import("./components/Divider")),
      { name: "Divider", mode: "static", group: "Layout", icon: Minus, props: {}, styleSections: ["size", "spacing", "border", "effects", "visibility", "custom"] },
    ),
    Heading: component(
      deferred(() => import("./components/Heading")),
      { name: "Heading", mode: "static", group: "Content", icon: HeadingIcon, props: { text: f.text({ required: true }), level: f.select(["1", "2", "3", "4", "5", "6"], { default: "2" }) } },
    ),
    Text: component(
      deferred(() => import("./components/Text")),
      { name: "Text", mode: "static", group: "Content", icon: Pilcrow, props: { text: f.text({ required: true }) } },
    ),
    RichText: component(
      deferred(() => import("./components/RichText")),
      { name: "RichText", mode: "static", group: "Content", icon: TextQuote, props: { body: f.richText({ required: true, embeds: options.richTextEmbeds ?? [], ...options.richText }) } },
    ),
    Image: component(
      deferred(() => import("./components/Image")),
      {
        name: "Image",
        mode: "static",
        group: "Content",
        icon: ImageIcon,
        props: {
          image: options.remoteImages ? f.image({ required: true }) : f.asset({ required: true, accept: "image/*" }),
          shape: f.select(SHAPES, { default: "original" }),
          caption: f.text(),
          sizes: f.text({ label: "Shown width", help: "Examples: “100vw”, “50vw”, “(min-width: 60rem) 50vw, 100vw”." }),
        },
      },
    ),
    Video: component(
      deferred(() => import("./components/Video")),
      {
        name: "Video",
        mode: "static",
        group: "Content",
        icon: VideoIcon,
        props: {
          file: f.asset({ accept: "video/*", help: "A video from the asset library." }),
          url: f.text({ label: "Or a link", help: "A video on YouTube or Vimeo." }),
          title: f.text({ help: "Describe the video for people who can't see it." }),
          poster: f.asset({ accept: "image/*" }),
          shape: f.select(FRAME_SHAPES, { default: "16:9" }),
        },
      },
    ),
    Button: component(
      deferred(() => import("./components/Button")),
      {
        name: "Button",
        mode: "static",
        group: "Content",
        icon: MousePointerClick,
        props: { label: f.text({ required: true }), to: f.link({ required: true }), variant: f.select(["primary", "secondary", "link"], { default: "primary" }), newTab: f.boolean({ label: "Open in a new tab", default: false }) },
      },
    ),
    Embed: component(
      deferred(() => import("./components/Embed")),
      {
        name: "Embed",
        mode: "static",
        group: "Content",
        icon: AppWindow,
        props: {
          url: f.text({ label: "Address", required: true, help: "Paste a link from YouTube, Vimeo, Google Maps, OpenStreetMap or Spotify. Others are shown as plain links." }),
          title: f.text({ help: "Describe the embedded content for people who can't see it." }),
          shape: f.select(FRAME_SHAPES, { default: "16:9" }),
        },
      },
    ),
    Form: component(
      deferred(() => import("./components/Form")),
      {
        name: "Form",
        mode: "static",
        group: "Content",
        icon: FormInput,
        props: {
          name: f.text({ label: "Form", required: true, default: "contact", help: "Which form handler on the site receives submissions." }),
          fields: f.array(
            f.object({
              label: f.text({ required: true }),
              name: f.text({ required: true, help: "The field name the form handler expects." }),
              type: f.select(["text", "email", "tel", "textarea", "checkbox"], { default: "text" }),
              required: f.boolean({ default: false }),
            }),
            {
              default: [
                { label: "Name", name: "name", type: "text", required: true },
                { label: "Email", name: "email", type: "email", required: true },
                { label: "Message", name: "message", type: "textarea", required: true },
              ],
            },
          ),
          submitLabel: f.text({ label: "Button", default: "Send" }),
          sent: f.text({ label: "Thank-you message", default: "Thank you. Your message was sent." }),
        },
      },
    ),
  };
}

/**
 * A block of markup that can't be modelled: an import's custom code or embed (FIELD-4). It is stored as it is, shown in
 * the editor as its source, and written into the published page only with `allowRawHtml`: `true` writes it as stored, and
 * a list of hosts writes only what runs or loads from them (`sanitizeHtml`). Scripts in it never run in the
 * editor's preview. A host adds it on purpose: it isn't one of the starter blocks.
 */
export function rawHtmlBlock(options: { allowRawHtml?: boolean | RawHtmlHosts } = {}) {
  rawHtmlPolicy.allow = options.allowRawHtml === true || typeof options.allowRawHtml === "object";
  rawHtmlPolicy.hosts = typeof options.allowRawHtml === "object" ? options.allowRawHtml : undefined;
  return component(deferred(() => import("./components/RawHtml")), {
    name: "RawHtml",
    label: "Raw HTML",
    mode: "static",
    group: "Content",
    icon: CodeXml,
    props: { html: f.text({ label: "HTML", required: true }) },
  });
}
