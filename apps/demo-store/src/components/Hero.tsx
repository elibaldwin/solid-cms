import { editable } from "@cms/solid/edit";
import { Image, type ImageAsset } from "@cms/solid/image";
import { Show } from "solid-js";

/** A large photo or a block of color, with a headline, a line or two, and a way in. */
export default function Hero(props: { title: string; text?: string; image?: ImageAsset; to?: { href: string | null }; action?: string; tone: string; class?: string; id?: string }) {
  return (
    <section id={props.id} class={["fern-hero", props.class]} data-tone={props.image && props.tone === "photo" ? "photo" : props.tone === "photo" ? "pine" : props.tone}>
      <Show when={props.tone === "photo" && props.image}>{(image) => <Image class="fern-hero-photo" asset={image()} sizes="100vw" loading="eager" />}</Show>
      <div class="fern-hero-text">
        <h1 data-cms-edit={editable("title")}>{props.title}</h1>
        <Show when={props.text}>
          <p data-cms-edit={editable("text")}>{props.text}</p>
        </Show>
        <Show when={props.to?.href}>
          {(href) => (
            <a class="fern-button" href={href()}>
              {props.action || "Shop now"}
            </a>
          )}
        </Show>
      </div>
    </section>
  );
}
