import { For, Show, createEffect } from "solid-js";
import { basket, money, useHydrated } from "../cart/store";

/** The basket: a button in the header with the count, and a panel that slides over the page. */
export default function CartDrawer(props: { class?: string; id?: string }) {
  const ready = useHydrated();
  const lines = () => (ready() ? basket.lines() : []);
  createEffect(
    () => basket.open(),
    (open) => {
      if (!open) return;
      const close = (event: KeyboardEvent) => event.key === "Escape" && basket.setOpen(false);
      document.addEventListener("keydown", close);
      return () => document.removeEventListener("keydown", close);
    },
  );
  return (
    <div id={props.id} class={["fern-cart", props.class]}>
      <button type="button" class="fern-cart-toggle" aria-expanded={basket.open() ? "true" : "false"} aria-controls="fern-cart-panel" onClick={() => basket.setOpen(!basket.open())}>
        Basket <span class="fern-cart-count">{ready() ? basket.count() : 0}</span>
      </button>
      <Show when={basket.open()}>
        <section class="fern-cart-panel" id="fern-cart-panel" aria-label="Your basket">
          <header>
            <h2>Your basket</h2>
            <button type="button" class="fern-link" onClick={() => basket.setOpen(false)}>
              Close
            </button>
          </header>
          <Show when={lines().length > 0} fallback={<p class="fern-muted">Nothing in it yet.</p>}>
            <ul class="fern-cart-lines">
              <For each={lines()}>
                {(line) => (
                  <li>
                    <a href={line.path}>{line.title}</a>
                    <span class="fern-muted">{line.variant === "default" ? "" : line.variant}</span>
                    <span class="fern-cart-line-end">
                      <button type="button" class="fern-chip" aria-label={`One fewer ${line.title}`} onClick={() => basket.setQuantity(line.id, line.variant, line.quantity - 1)}>
                        −
                      </button>
                      <span aria-label="Quantity">{line.quantity}</span>
                      <button type="button" class="fern-chip" aria-label={`One more ${line.title}`} onClick={() => basket.setQuantity(line.id, line.variant, line.quantity + 1)}>
                        +
                      </button>
                      <strong>{money(line.price * line.quantity)}</strong>
                    </span>
                  </li>
                )}
              </For>
            </ul>
            <p class="fern-cart-total">
              Total <strong>{money(basket.total())}</strong>
            </p>
            <a class="fern-button" href="/checkout">
              Check out
            </a>
          </Show>
        </section>
      </Show>
    </div>
  );
}
