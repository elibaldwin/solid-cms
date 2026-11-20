import { Image, type ImageAsset } from "@cms/solid/image";
import { Show } from "solid-js";

/** An image, from the library or from another site, with a caption and a rule in a color of the editor's choosing. */
export default function Figure(props: { image?: ImageAsset; caption?: string; rule?: string; kinds?: string[]; id?: string; class?: string }) {
  return (
    <figure id={props.id} class={props.class} data-kinds={props.kinds?.join(" ") || undefined} style={props.rule ? { "border-inline-start": `4px solid ${props.rule}`, "padding-inline-start": "0.75rem" } : undefined}>
      <Image asset={props.image} sizes="(min-width: 60rem) 60rem, 100vw" />
      <Show when={props.caption}>
        <figcaption>{props.caption}</figcaption>
      </Show>
    </figure>
  );
}
