import { editable } from "@cms/solid/edit";
import { Image as Picture, type ImageAsset } from "@cms/solid/image";
import { Show } from "solid-js";

/** A picture from the asset library, at its own shape or cropped to one, with an optional caption. */
export default function Image(props: { image: ImageAsset; shape?: string; caption?: string; sizes?: string; class?: string; id?: string }) {
  return (
    <figure id={props.id} class={["cms-image", props.class]}>
      <Picture asset={props.image} ratio={props.shape && props.shape !== "original" ? props.shape : undefined} sizes={props.sizes || undefined} />
      <Show when={props.caption}>
        <figcaption data-cms-edit={editable("caption")}>{props.caption}</figcaption>
      </Show>
    </figure>
  );
}
