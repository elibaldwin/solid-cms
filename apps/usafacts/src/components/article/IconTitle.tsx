import { editable } from "@cms/solid/edit";
import { Image, type ImageAsset } from "@cms/solid/image";
import { RichText, type RichTextValue } from "@cms/solid/richtext";
import { Show } from "solid-js";
import { scaleOf } from "./theme";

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

/**
 * A title with an icon before it and a badge after it, the badge on the line of the title's last word. A library icon
 * is drawn when it is one of the icons here (the trending line); the live site's icon library isn't ported.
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
  const libraryIcon = () => (props.icon === "library" && props.iconName?.startsWith("trending") ? "trending" : undefined);
  return (
    <div id={props.id} class={["uf-icon-title", props.class]} data-style={styleOf(props.text)}>
      <Show when={libraryIcon()}>
        <svg class="uf-icon-title-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 17l6-6 4 4 8-8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
          <path d="M15 7h6v6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </Show>
      <Show when={props.icon === "upload" && props.iconImage?.url}>
        <Image asset={props.iconImage} alt="" class="uf-icon-title-icon" sizes="3rem" />
      </Show>
      <div class="uf-icon-title-line">
        <div class="uf-icon-title-text uf-rich-text" data-cms-edit={editable("text")}>
          <RichText doc={props.text} />
        </div>
        <Show when={props.badge === "text" && props.badgeText?.trim()}>
          <span class="uf-icon-title-badge" data-scale={scaleOf(props.badgeColor) ?? "yellow"}>
            {props.badgeText}
          </span>
        </Show>
        <Show when={props.badge === "upload" && props.badgeImage?.url}>
          <Image asset={props.badgeImage} alt="" class="uf-icon-title-badge-image" sizes="3rem" />
        </Show>
      </div>
    </div>
  );
}
