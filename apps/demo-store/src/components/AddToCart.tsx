import { Show, createEffect, createSignal } from "solid-js";
import { firstVariant, type Offer } from "../cart/offer";
import { basket, money } from "../cart/store";

interface Product {
  title: string;
  path: string;
  offer: Offer | null;
  gallery?: { url: string }[];
}

/** Adds the variant chosen in the picker to the basket. Sold out is said, not hidden. */
export default function AddToCart(props: { product: { items: Product[] }; class?: string; id?: string }) {
  const product = () => props.product.items[0];
  const offer = () => product()?.offer ?? null;
  const variant = () => (offer() ? (basket.chosen(offer()!.id) ?? firstVariant(offer())) : "default");
  const stock = () => offer()?.variants.find((each) => each.key === variant())?.stock ?? 0;
  const [quantity, setQuantity] = createSignal(1);
  createEffect(
    () => offer()?.id,
    () => basket.load(),
  );
  return (
    <Show when={offer()} fallback={
        <p id={props.id} class={["fern-muted", props.class]}>
          Not available to buy online.
        </p>
      }>
      {(item) => (
        <div id={props.id} class={["fern-buy", props.class]}>
          <label class="fern-quantity">
            <span>Quantity</span>
            <input type="number" min="1" max={Math.max(1, stock())} value={quantity()} onInput={(event) => setQuantity(Math.max(1, Number(event.currentTarget.value) || 1))} />
          </label>
          <button
            type="button"
            class="fern-button"
            disabled={stock() === 0}
            onClick={() =>
              basket.add({ id: item().id, variant: variant(), title: product()!.title, path: product()!.path, price: item().price, ...(product()!.gallery?.[0] ? { image: product()!.gallery![0]!.url } : {}) }, quantity())
            }
          >
            {stock() === 0 ? "Sold out" : `Add to basket · ${money(item().price * quantity())}`}
          </button>
        </div>
      )}
    </Show>
  );
}
