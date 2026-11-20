import { Show } from "solid-js";
import { money } from "../cart/store";
import { stockLabel, type Offer } from "../cart/offer";

/** One product, picked straight from the commerce platform's catalog, with the price and stock it has today. */
export default function ProductSpotlight(props: { offer?: Offer | null; note?: string; class?: string; id?: string }) {
  const stock = () => props.offer?.variants.reduce((total, variant) => total + variant.stock, 0) ?? 0;
  return (
    <Show when={props.offer} fallback={<aside id={props.id} class={["fern-spotlight", props.class]}>This product is no longer sold.</aside>}>
      {(offer) => (
        <aside id={props.id} class={["fern-spotlight", props.class]}>
          <p class="fern-eyebrow">From the shop</p>
          <h3>
            <a href={`/products/${offer().handle}`}>{offer().title}</a>
          </h3>
          <Show when={props.note}>{(note) => <p>{note()}</p>}</Show>
          <p class="fern-card-price">
            <strong>{money(offer().price)}</strong> <span class="fern-badge" data-tone={stock() === 0 ? "sold" : "ok"}>{stockLabel(stock())}</span>
          </p>
        </aside>
      )}
    </Show>
  );
}
