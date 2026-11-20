import { For, Show, createEffect } from "solid-js";
import { basket } from "../cart/store";
import { firstVariant, stockLabel, type Offer } from "../cart/offer";

interface Product {
  title: string;
  options?: { name: string; values: string[] }[];
  offer: Offer | null;
}

/** A product's options, as buttons. What is chosen is shared with the basket button through the basket's store. */
export default function VariantPicker(props: { product: { items: Product[] }; class?: string; id?: string }) {
  const product = () => props.product.items[0];
  const offer = () => product()?.offer ?? null;
  const current = () => (offer() ? (basket.chosen(offer()!.id) ?? firstVariant(offer())) : "default");
  const values = () => offer()?.variants.find((variant) => variant.key === current())?.values ?? [];
  createEffect(
    () => offer()?.id,
    () => basket.load(),
  );
  const pick = (option: number, value: string) => {
    const next = values().map((each, index) => (index === option ? value : each));
    const variant = offer()?.variants.find((each) => each.values.every((part, index) => part === next[index]));
    if (variant && offer()) basket.choose(offer()!.id, variant.key);
  };
  const stockOf = (option: number, value: string) => {
    const next = values().map((each, index) => (index === option ? value : each));
    return offer()?.variants.find((each) => each.values.every((part, index) => part === next[index]))?.stock ?? 0;
  };
  return (
    <Show when={(product()?.options?.length ?? 0) > 0}>
      <div id={props.id} class={["fern-picker", props.class]}>
        <For each={product()?.options ?? []}>
          {(option, index) => (
            <fieldset class="fern-option">
              <legend>
                {option.name}: <strong>{values()[index()]}</strong>
              </legend>
              <div class="fern-option-values">
                <For each={option.values}>
                  {(value) => (
                    <button
                      type="button"
                      class="fern-chip"
                      aria-pressed={values()[index()] === value ? "true" : "false"}
                      data-sold-out={stockOf(index(), value) === 0 ? "" : undefined}
                      aria-label={`${option.name} ${value}${stockOf(index(), value) === 0 ? ", sold out" : ""}`}
                      onClick={() => pick(index(), value)}
                    >
                      {value}
                    </button>
                  )}
                </For>
              </div>
            </fieldset>
          )}
        </For>
        <p class="fern-stock" role="status">
          {stockLabel(offer()?.variants.find((variant) => variant.key === current())?.stock ?? 0)}
        </p>
      </div>
    </Show>
  );
}
