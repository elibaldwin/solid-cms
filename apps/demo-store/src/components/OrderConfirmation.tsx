import { Show, createEffect, createSignal } from "solid-js";
import { basket, money } from "../cart/store";

/** The end of the checkout: the order's number, and an empty basket. */
export default function OrderConfirmation(props: { class?: string; id?: string }) {
  const [order, setOrder] = createSignal<{ number: string; total: number } | null>(null);
  createEffect(
    () => true,
    () => {
      const params = new URLSearchParams(location.search);
      const number = params.get("order");
      if (!number) return;
      setOrder({ number, total: Number(params.get("total") ?? 0) });
      basket.load();
      // Once every island on the page has hydrated: the basket in the header reads the stored basket as it does.
      setTimeout(() => basket.clear());
    },
  );
  return (
    <section id={props.id} class={["fern-confirmation", props.class]} aria-live="polite">
      <Show when={order()} fallback={<p>There is no order to show. <a href="/">Back to the shop</a>.</p>}>
        {(placed) => (
          <>
            <p class="fern-confirmation-number">
              Order <strong>{placed().number}</strong>
            </p>
            <p>
              Thank you. We have your order for {money(placed().total)}, and a note is on its way to you. (This is a demo: nothing was charged.)
            </p>
          </>
        )}
      </Show>
    </section>
  );
}
