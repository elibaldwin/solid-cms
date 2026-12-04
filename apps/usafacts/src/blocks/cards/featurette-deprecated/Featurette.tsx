import { editable } from "@cms/solid/edit";
import { Image, type ImageAsset } from "@cms/solid/image";
import { Show } from "solid-js";
import { publicHref } from "../../../shared/links";

interface ThemeColor {
  "500"?: { token?: string };
  "600"?: { token?: string };
}

/**
 * A theme's palette token as a custom property, magenta when the page has no property of that name: the theme's
 * aliases (guide-page-*, purple-new) have none.
 */
const color = (value: { token?: string } | undefined, fallback: string) => {
  const token = /^palette\.([\w-]+)\.(\d+)$/.exec(value?.token ?? "");
  return token ? `var(--palette-${token[1]}-${token[2]}, var(${fallback}))` : undefined;
};

/**
 * The older featurette (HOME-1): a link in its theme color, its icon beside its title, line and button. Without a
 * theme color it is magenta.
 */
export default function Featurette(props: { title?: string; subtitle?: string; image?: ImageAsset; color?: unknown; url?: string; buttonText?: string; openInNewWindow?: boolean; id?: string; class?: string }) {
  const theme = () => props.color as ThemeColor | undefined;
  const colors = () => {
    const base = color(theme()?.["500"], "--palette-magenta-500");
    return base ? { "--featurette-bg": base, "--featurette-hover": color(theme()?.["600"], "--palette-magenta-600") ?? base } : undefined;
  };
  return (
    <a id={props.id} class={["uf-featurette-old", props.class]} style={colors()} href={publicHref(props.url || undefined)} target={props.openInNewWindow ? "_blank" : undefined} rel={props.openInNewWindow ? "noreferrer" : undefined}>
      <Image class="uf-featurette-old-image" asset={props.image} alt="" sizes="(min-width: 64rem) 20.625rem, 11.25rem" />
      <span class="uf-featurette-old-text">
        <span class="uf-featurette-old-title display-2" data-cms-edit={editable("title")}>
          {props.title}
        </span>
        <span class="uf-featurette-old-subtitle body-lg" data-cms-edit={editable("subtitle")}>
          {props.subtitle}
        </span>
        <Show when={props.buttonText?.trim()}>
          <span class="uf-btn uf-featurette-old-button body-md" data-look="outline-on-dark" data-cms-edit={editable("buttonText")}>
            {props.buttonText}
          </span>
        </Show>
      </span>
    </a>
  );
}
