import { Show } from "solid-js";
import type { Offer } from "../cart/offer";
import { money } from "../cart/store";

/** The top of a product page: its collection, name, line and price, as the commerce platform has it now. */
export default function ProductSummary(props: { product: { items: { title: string; tagline?: string; offer: Offer | null; collection?: { title: string; path: string } }[] }; class?: string; id?: string }) {
  const product = () => props.product.items[0];
  return (
    <Show when={product()}>
      {(item) => (
        <header id={props.id} class={["fern-summary", props.class]}>
          <Show when={item().collection}>
            {(collection) => (
              <a class="fern-eyebrow" href={collection().path}>
                {collection().title}
              </a>
            )}
          </Show>
          <h1>{item().title}</h1>
          <Show when={item().tagline}>{(tagline) => <p class="fern-tagline">{tagline()}</p>}</Show>
          <p class="fern-price">{item().offer ? money(item().offer!.price) : "Not available online"}</p>
        </header>
      )}
    </Show>
  );
}
