import { For, Show, createEffect, createSignal } from "solid-js";
import { basket, money, useHydrated } from "../cart/store";

/**
 * The mock checkout: the basket, and a form that posts to the site, which places the order with the commerce
 * platform and sends the browser on to the confirmation. Prices are checked again there.
 */
export default function Checkout(props: { note: string; class?: string; id?: string }) {
  // Why the last attempt was refused, when the platform sent the browser back here.
  const [problem, setProblem] = createSignal("");
  const ready = useHydrated();
  const current = () => (ready() ? basket.lines() : []);
  createEffect(
    () => ready(),
    (hydrated) => {
      if (!hydrated) return;
      const said = new URLSearchParams(location.search).get("problem");
      if (said) setProblem(said === "empty" ? "Your basket was empty, or the form wasn't filled in." : said);
    },
  );
  const lines = () => JSON.stringify(current().map((line) => ({ id: line.id, variant: line.variant, quantity: line.quantity })));
  return (
    <section id={props.id} class={["fern-checkout", props.class]} aria-label="Checkout">
      <Show when={problem()}>
        <p class="fern-problem" role="alert">
          {problem()}
        </p>
      </Show>
      <Show when={current().length > 0} fallback={<p>Your basket is empty. <a href="/">Back to the shop</a>.</p>}>
        <ul class="fern-cart-lines">
          <For each={current()}>
            {(line) => (
              <li>
                <span>
                  {line.quantity} × {line.title}
                </span>
                <span class="fern-muted">{line.variant === "default" ? "" : line.variant}</span>
                <strong>{money(line.price * line.quantity)}</strong>
              </li>
            )}
          </For>
        </ul>
        <p class="fern-cart-total">
          Total <strong>{money(basket.total())}</strong>
        </p>
        <form class="fern-form" method="post" action="/checkout/place">
          <input type="hidden" name="lines" value={lines()} />
          <label>
            <span>Name</span>
            <input name="name" required autocomplete="name" />
          </label>
          <label>
            <span>Email</span>
            <input name="email" type="email" required autocomplete="email" />
          </label>
          <label>
            <span>Address</span>
            <textarea name="address" rows={3} required autocomplete="street-address" />
          </label>
          <p class="fern-muted">{props.note}</p>
          <button type="submit" class="fern-button">
            Place order · {money(basket.total())}
          </button>
        </form>
      </Show>
    </section>
  );
}
