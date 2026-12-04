import { editable } from "@cms/solid/edit";
import { Image, type ImageAsset } from "@cms/solid/image";
import { Show } from "solid-js";
import { publicHref } from "../../../shared/links";

/** A wide link to a page (HOME-1): its title, a line about it and a button, with a picture beside them from lg up. */
export default function FeaturetteV2(props: { title?: string; subtitle?: string; image?: ImageAsset; url?: string; buttonText?: string; openInNewWindow?: boolean; id?: string; class?: string }) {
  return (
    <div id={props.id} class={["uf-featurette", props.class]}>
    <a class="uf-featurette-link" href={publicHref(props.url || undefined)} target={props.openInNewWindow ? "_blank" : undefined} rel={props.openInNewWindow ? "noreferrer" : undefined}>
      <span class="uf-featurette-text">
        <span class="uf-featurette-title display-2" data-cms-edit={editable("title")}>
          {props.title}
        </span>
        <span class="uf-featurette-subtitle body-lg" data-cms-edit={editable("subtitle")}>
          {props.subtitle}
        </span>
        <Show when={props.buttonText?.trim()}>
          <span class="uf-btn cta-text uf-featurette-button" data-look="outline" data-size="small" data-cms-edit={editable("buttonText")}>
            {props.buttonText}
          </span>
        </Show>
      </span>
      <Image class="uf-featurette-image" asset={props.image} alt="" sizes="(min-width: 64rem) 41.75rem, 100vw" />
    </a>
    </div>
  );
}
