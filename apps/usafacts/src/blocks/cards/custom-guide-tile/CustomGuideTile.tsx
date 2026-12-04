import { editable } from "@cms/solid/edit";
import { Image, type ImageAsset } from "@cms/solid/image";
import { For, Show } from "solid-js";
import { firstWord } from "../../../shared/anchor";
import { publicHref } from "../../../shared/links";

interface ThemeColor {
  "500"?: unknown;
}

const SCALES = new Set(["grey", "orange", "red", "yellow", "olive", "green", "blue", "indigo", "lavender", "purple", "magenta"]);

/** The palette scale a theme color names: its 500 token's, with the names only Builder used folded into theirs. */
const scaleOf = (color: ThemeColor | undefined) => {
  // A color arrives as its token's custom property, or as the token it names.
  const value = color?.["500"];
  const token = typeof value === "string" ? value.match(/^var\(--palette-([a-z-]+)-\d+\)$/)?.[1] : (value as { token?: unknown } | null | undefined)?.token;
  const scale = typeof token === "string" ? (token.includes(".") ? token.split(".")[1] : token)?.replace(/^guide-page-/, "").replace(/-new$/, "") : undefined;
  return scale && SCALES.has(scale) ? scale : "grey";
};

const SIZES = new Set(["1/3", "2/3", "3/3"]);

/**
 * A tile that links to a page, written by hand: the categories, the title, from two thirds wide its description and
 * button, and its image; filled in its theme color or outlined on grey. It spans one, two or three of its grid's
 * columns.
 */
export default function CustomGuideTile(props: {
  size?: string;
  variant?: string;
  title?: string;
  description?: string;
  color?: ThemeColor;
  primaryCategory?: { name?: unknown };
  secondaryCategory?: { name?: unknown };
  url?: string;
  image?: ImageAsset;
  openInNewWindow?: boolean;
  buttonText?: string;
  id?: string;
  class?: string;
}) {
  const scale = () => scaleOf(props.color);
  const categories = () => [props.primaryCategory?.name, props.secondaryCategory?.name].flatMap((name) => (typeof name === "string" && firstWord(name) ? [firstWord(name)!] : []));
  const colors = () => ({
    "--tile-color": `var(--palette-${scale()}-500)`,
    "--tile-hover": `color-mix(in srgb, var(--palette-${scale()}-600, var(--palette-${scale()}-500)) 33%, var(--palette-${scale()}-500))`,
    "--tile-outline-hover": `var(--palette-${scale()}-800, var(--palette-${scale()}-700))`,
  });
  return (
    <a
      id={props.id}
      class={["uf-custom-tile", props.class]}
      data-size={SIZES.has(props.size ?? "") ? props.size : "1/3"}
      data-variant={props.variant === "outline" ? "outline" : "filled"}
      style={colors()}
      href={publicHref(props.url || undefined)}
      target={props.openInNewWindow ? "_blank" : undefined}
      rel={props.openInNewWindow ? "noopener" : undefined}
    >
      <span class="uf-custom-tile-text">
        <Show when={categories().length > 0}>
          <span class="uf-custom-tile-eyebrow body-sm">
            <For each={categories()}>{(name) => <span>{name}</span>}</For>
          </span>
        </Show>
        <span class={["uf-custom-tile-title display-3", props.size === "3/3" && "md:display-2", props.size === "2/3" && "lg:display-2"]} data-cms-edit={editable("title")}>
          {props.title}
        </span>
        <Show when={props.description}>
          <span class="uf-custom-tile-description body-lg" data-cms-edit={editable("description")}>
            {props.description}
          </span>
        </Show>
        <Show when={props.buttonText?.trim()}>
          <span class="uf-btn uf-custom-tile-button" data-look={props.variant === "outline" ? "outline" : "outline-on-dark"} data-cms-edit={editable("buttonText")}>
            {props.buttonText}
          </span>
        </Show>
      </span>
      <Image class="uf-custom-tile-image" asset={props.image} alt="" sizes="(min-width: 768px) 24rem, 90vw" />
    </a>
  );
}
