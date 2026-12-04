import { editable } from "@cms/solid/edit";
import { Image, type ImageAsset } from "@cms/solid/image";
import type { RichTextValue } from "@cms/solid/richtext";
import { Dynamic } from "@solidjs/web";
import { Show } from "solid-js";
import { scaleOf } from "../../../design/theme";
import { Icon } from "../../../icons/Icon";

interface Node {
  type?: string;
  attrs?: { level?: number };
}

/** The live site's type for a title by its heading level: h1, then h2 and h3, then h4, then the rest; body text for a paragraph. */
const styleOf = (doc: RichTextValue | undefined): string => {
  const first = (doc as { content?: Node[] } | undefined)?.content?.[0];
  if (first?.type !== "heading") return "body";
  const level = first.attrs?.level ?? 2;
  return level === 1 ? "display-1" : level <= 3 ? "display-2" : level === 4 ? "display-3" : "display-4";
};

interface TextNode {
  type?: string;
  text?: string;
  attrs?: { level?: number };
  content?: TextNode[];
}
const textOf = (node: TextNode | undefined): string => (node?.text ?? "") + (node?.content ?? []).map(textOf).join("");

/** The first size the text is set in, as live puts its classes on the whole title: a size, or a display style. */
const sizeOf = (node: TextNode | undefined): string | undefined => {
  for (const mark of (node as { marks?: { type: string; attrs?: { token?: string } }[] } | undefined)?.marks ?? []) {
    const token = mark.type === "textSize" ? mark.attrs?.token : undefined;
    if (token) return token.replace(/^text\./, "");
  }
  for (const child of node?.content ?? []) {
    const found = sizeOf(child);
    if (found) return found;
  }
  return undefined;
};
const SIZE_STYLE: Readonly<Record<string, string>> = { huge: "body-lg", large: "body", small: "body-sm" };
/** The styles the title takes as a class; any other ("body") keeps the block's body-md. */
const CLASSED = new Set(["body-lg", "body-sm", "display-1", "display-2", "display-3", "display-4"]);

/** As live (icon-title.tsx): the first heading's words, or all of them, as plain text, and its tag. */
const titleOf = (doc: RichTextValue | undefined): { text: string; tag?: string } => {
  const content = (doc as { content?: TextNode[] } | undefined)?.content ?? [];
  const heading = content.find((node) => node.type === "heading");
  if (heading) return { text: textOf(heading), tag: `h${Math.min(5, Math.max(1, heading.attrs?.level ?? 2))}` };
  return { text: content.map(textOf).join("") };
};

/**
 * A title with an icon before it and a badge after it, as live draws it (icon-title.tsx): its words as plain text in its
 * heading's display style, the last word and the badge kept together on one line. A library icon is drawn from the
 * icon set by its stored name (ICON-4).
 */
export default function IconTitle(props: {
  text?: RichTextValue;
  icon?: string;
  iconName?: string;
  iconImage?: ImageAsset;
  badge?: string;
  badgeText?: string;
  badgeColor?: string;
  badgeImage?: ImageAsset;
  id?: string;
  class?: string;
}) {
  const libraryIcon = () => (props.icon === "library" ? props.iconName?.trim() : undefined);
  const title = () => titleOf(props.text);
  // live's splitLastWord: a one-word title has no last word apart, and so no badge.
  const words = () => {
    const text = title().text.trim();
    const at = text.lastIndexOf(" ");
    return at < 0 ? { leading: text, last: "" } : { leading: text.slice(0, at), last: text.slice(at + 1) };
  };
  const style = () => {
    const size = sizeOf(props.text as TextNode | undefined);
    return size ? (SIZE_STYLE[size] ?? size) : styleOf(props.text);
  };
  const cap = () => (["display-4", "body"].includes(styleOf(props.text)) ? "12" : "14");
  return (
    <div id={props.id} class={["uf-icon-title", CLASSED.has(style()) ? style() : "body-md", props.class]} data-style={style()} data-badge-cap={cap()}>
      <Show when={libraryIcon()}>{(name) => <Icon name={name()} class="uf-icon-title-icon" />}</Show>
      <Show when={props.icon === "upload" && props.iconImage?.url}>
        <Image asset={props.iconImage} alt="" class="uf-icon-title-icon" sizes="3rem" />
      </Show>
      <div class="uf-icon-title-line">
        <Dynamic component={title().tag ?? "span"} class="uf-icon-title-text" data-cms-edit={editable("text")}>
          {words().leading}
          <Show when={words().last}>
            {" "}
            <span class="uf-icon-title-last">
              <span>{words().last}</span>
              <Show when={props.badge === "text" && props.badgeText?.trim()}>
                <span class={["uf-icon-title-badge badge-text", cap() === "12" ? "badge-text-cap-12" : "badge-text-cap-14"]} data-scale={scaleOf(props.badgeColor) ?? "yellow"}>
                  {props.badgeText}
                </span>
              </Show>
              <Show when={props.badge === "upload" && props.badgeImage?.url}>
                <Image asset={props.badgeImage} alt="" class="uf-icon-title-badge-image" sizes="3rem" />
              </Show>
            </span>
          </Show>
        </Dynamic>
      </div>
    </div>
  );
}
