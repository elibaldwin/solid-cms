import { editable } from "@cms/solid/edit";
import { Image, type ImageAsset } from "@cms/solid/image";
import { For, Show } from "solid-js";
import { Arrow } from "../../../components/newsletter/newsletter";
import { publicHref } from "../../../shared/links";

const COLORS = new Set(["Indigo", "Purple", "Green", "Lavender", "Blue", "Yellow", "Magenta"]);

/**
 * A feature card (HOME-1): a picture across its top, or its icon over a wave in its color, then the eyebrow, the
 * title, the description and a button or arrow. Its analytics event isn't sent (QUIET-2).
 */
export default function FancyCard(props: {
  title?: string;
  url?: string;
  preheader?: string[];
  description?: string;
  buttonText?: string;
  icon?: ImageAsset;
  desktopCardImage?: ImageAsset;
  mobileCardImage?: ImageAsset;
  color?: string;
  id?: string;
  class?: string;
}) {
  const color = () => (COLORS.has(props.color ?? "") ? props.color!.toLowerCase() : "lavender");
  const pictures = () => Boolean(props.desktopCardImage && props.mobileCardImage);
  return (
    <a id={props.id} class={["uf-fancy-card", props.class]} data-color={color()} href={publicHref(props.url || undefined)}>
      <Show
        when={pictures()}
        fallback={
          <span class="uf-fancy-card-art">
            <svg class="uf-fancy-card-wave" viewBox="0 0 300 120" preserveAspectRatio="none" aria-hidden="true">
              <path d="M0 40C60 0 110 0 160 30S250 70 300 10V120H0Z" fill="currentColor" />
            </svg>
            <Image class="uf-fancy-card-icon" asset={props.icon} alt="" sizes="9rem" />
          </span>
        }
      >
        <span class="uf-fancy-card-pictures">
          <Image class="uf-fancy-card-desktop" asset={props.desktopCardImage} alt="" sizes="26rem" />
          <Image class="uf-fancy-card-phone" asset={props.mobileCardImage} alt="" sizes="100vw" />
        </span>
      </Show>
      <span class="uf-fancy-card-body">
        <span class="uf-fancy-card-text">
          <Show when={(props.preheader ?? []).some((tag) => tag?.trim())}>
            <span class="uf-fancy-card-eyebrow eyebrow">
              <For each={(props.preheader ?? []).filter((tag) => tag?.trim())}>{(tag) => <span>{tag}</span>}</For>
            </span>
          </Show>
          <span class="uf-fancy-card-title display-3" data-cms-edit={editable("title")}>
            {props.title}
          </span>
          <Show when={props.description?.trim()}>
            <span class="uf-fancy-card-description body-md" data-cms-edit={editable("description")}>
              {props.description}
            </span>
          </Show>
        </span>
        <Show
          when={props.buttonText?.trim()}
          fallback={
            <span class="uf-fancy-card-arrow" aria-hidden="true">
              <Arrow />
            </span>
          }
        >
          <span class="uf-fancy-card-button cta-text" data-cms-edit={editable("buttonText")}>
            {props.buttonText}
          </span>
        </Show>
      </span>
    </a>
  );
}
