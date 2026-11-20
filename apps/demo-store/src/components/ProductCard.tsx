import { Image } from "@cms/solid/image";
import { Show } from "solid-js";
import { money } from "../cart/store";
import type { ProductTeaser } from "./product";

/** A product in a grid: its photo, name, line and price. Price and stock are the commerce platform's, read with the page. */
export default function ProductCard(props: { product: ProductTeaser; class?: string; id?: string }) {
  const stock = () => props.product.offer?.variants.reduce((total, variant) => total + variant.stock, 0) ?? 0;
  return (
    <article id={props.id} class={["fern-card", props.class]}>
      <Show when={props.product.gallery?.[0]}>{(photo) => <Image class="fern-card-photo" asset={photo()} ratio="4:3" sizes="(min-width: 1080px) 18rem, (min-width: 720px) 33vw, 100vw" />}</Show>
      <h3 class="fern-card-title">
        <a href={props.product.path}>{props.product.title}</a>
      </h3>
      <Show when={props.product.tagline}>{(tagline) => <p class="fern-muted">{tagline()}</p>}</Show>
      <p class="fern-card-price">
        <Show when={props.product.offer} fallback={<span class="fern-muted">Price on request</span>}>
          {(offer) => <strong>{money(offer().price)}</strong>}
        </Show>
        <Show when={props.product.offer && stock() === 0}>
          <span class="fern-badge" data-tone="sold">Sold out</span>
        </Show>
      </p>
    </article>
  );
}
