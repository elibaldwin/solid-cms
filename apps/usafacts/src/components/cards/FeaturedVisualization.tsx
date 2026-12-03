import { editable } from "@cms/solid/edit";
import { Image, type ImageAsset } from "@cms/solid/image";
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { publicHref } from "../../links";
import { Icon } from "../../icons/Icon";
import { featuredTarget } from "./featured";

const firstWords = (...values: (string | undefined)[]) => values.map((value) => value?.trim()).find(Boolean);

/**
 * A chart's image on grey, as a link to where it is explored, with its button: below the image on a phone, in the
 * corner from md. With no destination it leads to the page it picked, and the link is named for the visualization, or
 * that page, so it isn't announced as just "Explore". A picked chart is shown as its picture in place of the image,
 * where its stored code names one. A title and a description, when given, sit above the visual (IMP-9). Its impression
 * isn't reported (QUIET-2).
 */
export default function FeaturedVisualization(props: {
  image?: ImageAsset;
  url?: string;
  buttonText?: string;
  title?: string;
  description?: string;
  accessibleLabel?: string;
  page?: { path?: unknown; title?: unknown };
  chart?: unknown;
  id?: string;
  class?: string;
}) {
  const label = () => firstWords(props.buttonText) ?? "Explore";
  const target = () => featuredTarget(props);
  const href = () => target().href;
  const name = () => (target().named ? `${label()}: ${target().named}` : undefined);
  const chartPicture = () => target().picture;
  const card = (): JSX.Element => (
    <div class="uf-featured-viz-card">
      <Show when={firstWords(props.title) ?? firstWords(props.description)}>
        <div class="uf-featured-viz-head">
          <Show when={firstWords(props.title)}>
            <h3 class="uf-featured-viz-title display-2" data-cms-edit={editable("title")}>
              {props.title}
            </h3>
          </Show>
          <Show when={firstWords(props.description)}>
            <p class="uf-featured-viz-description body-lg" data-cms-edit={editable("description")}>
              {props.description}
            </p>
          </Show>
        </div>
      </Show>
      <div class="uf-featured-viz-visual">
        <Show when={chartPicture()} fallback={<Show when={props.image}><Image class="uf-featured-viz-image" asset={props.image} alt="" sizes="(min-width: 64.0625rem) 60rem, 100vw" /></Show>}>
          {(src) => <img class="uf-featured-viz-chart" src={src()} alt="" loading="lazy" />}
        </Show>
      </div>
      <Show when={href()}>
        <span class="uf-btn cta-text uf-featured-viz-button" data-look="black" data-full="" data-place="below">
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
        <span class="uf-btn cta-text uf-featured-viz-button" data-look="black" data-place="corner" aria-hidden="true">
          {label()}
          <Icon name="arrow-right-full" class="uf-btn-icon" />
        </span>
      </a>
    </Show>
  );
}
