import { Image, type ImageAsset } from "@cms/solid/image";
import { For, Show, createSignal } from "solid-js";

/** A product's photos: one large, the rest to choose from, and a closer look on request. */
export default function ProductGallery(props: { product: { items: { title: string; gallery?: ImageAsset[] }[] }; class?: string; id?: string }) {
  const photos = () => props.product.items[0]?.gallery ?? [];
  const [current, setCurrent] = createSignal(0);
  const [zoomed, setZoomed] = createSignal(false);
  const shown = () => photos()[current()] ?? photos()[0];
  return (
    <Show when={shown()} fallback={<div id={props.id} class={["fern-gallery-empty", props.class]} />}>
      {(photo) => (
        <div id={props.id} class={["fern-gallery", props.class]} data-zoomed={zoomed() ? "" : undefined}>
          <button type="button" class="fern-gallery-main" aria-label={zoomed() ? "Zoom out" : "Zoom in"} aria-pressed={zoomed() ? "true" : "false"} onClick={() => setZoomed(!zoomed())}>
            <Image asset={photo()} ratio="4:3" sizes="(min-width: 720px) 40rem, 100vw" loading="eager" />
          </button>
          <Show when={photos().length > 1}>
            <ul class="fern-gallery-thumbs" aria-label={`Photos of ${props.product.items[0]?.title ?? "the product"}`}>
              <For each={photos()}>
                {(each, index) => (
                  <li>
                    <button type="button" aria-label={`Photo ${index() + 1}`} aria-current={index() === current() ? "true" : undefined} onClick={() => setCurrent(index())}>
                      <Image asset={each} ratio="1:1" sizes="5rem" />
                    </button>
                  </li>
                )}
              </For>
            </ul>
          </Show>
        </div>
      )}
    </Show>
  );
}
