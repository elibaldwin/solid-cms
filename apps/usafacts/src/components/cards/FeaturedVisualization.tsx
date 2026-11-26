import { editable } from "@cms/solid/edit";
import { Image, type ImageAsset } from "@cms/solid/image";
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { publicHref } from "../../links";
import { Icon } from "../../icons/Icon";

const firstWords = (...values: (string | undefined)[]) => values.map((value) => value?.trim()).find(Boolean);

/**
 * A chart's image on grey, as a link to where it is explored, with its button: below the image on a phone, in the
 * corner from md. The link is named for the visualization, so it isn't announced as just "Explore". Its impression
 * isn't reported (QUIET-2).
 */
export default function FeaturedVisualization(props: { image?: ImageAsset; url?: string; buttonText?: string; accessibleLabel?: string; id?: string; class?: string }) {
  const label = () => firstWords(props.buttonText) ?? "Explore";
  const href = () => firstWords(props.url);
  const name = () => (firstWords(props.accessibleLabel) ? `${label()}: ${firstWords(props.accessibleLabel)}` : undefined);
  const card = (): JSX.Element => (
    <div class="uf-featured-viz-card">
      <div class="uf-featured-viz-visual">
        <Show when={props.image}>
          <Image class="uf-featured-viz-image" asset={props.image} alt="" sizes="(min-width: 64.0625rem) 60rem, 100vw" />
        </Show>
      </div>
      <Show when={href()}>
        <span class="uf-btn uf-btn-cta uf-featured-viz-button" data-look="black" data-full="" data-place="below">
          <span data-cms-edit={editable("buttonText")}>{label()}</span>
          <Icon name="arrow-right-full" class="uf-btn-icon" />
        </span>
      </Show>
    </div>
  );
  return (
    <Show
      when={href()}
      fallback={
        <div id={props.id} class={["uf-featured-viz", props.class]}>
          {card()}
        </div>
      }
    >
      <a id={props.id} class={["uf-featured-viz", props.class]} href={publicHref(href())} aria-label={name()}>
        {card()}
        <span class="uf-btn uf-btn-cta uf-featured-viz-button" data-look="black" data-place="corner" aria-hidden="true">
          {label()}
          <Icon name="arrow-right-full" class="uf-btn-icon" />
        </span>
      </a>
    </Show>
  );
}
