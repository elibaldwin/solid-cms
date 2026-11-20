import type { FieldInputProps } from "@cms/editor";
import { Badge, Button, Icon, Input } from "@cms/ui";
import { Search } from "@cms/ui/icons";
import { For, Loading, Show, createMemo, createSignal } from "solid-js";
import { productsById, searchProducts } from "../server/catalog";
import "./commerce.css";

const money = (value: number) => `$${value.toFixed(2)}`;
const inStock = (item: { variants: { stock: number }[] }) => item.variants.reduce((total, variant) => total + variant.stock, 0);

/** Picks a product from the commerce platform's catalog: a search, and results with their price and stock. */
export default function ExternalProductInput(props: FieldInputProps) {
  const [words, setWords] = createSignal("");
  const [open, setOpen] = createSignal(false);
  const current = createMemo(() => (typeof props.value === "string" && props.value ? productsById([props.value]) : Promise.resolve([])));
  const results = createMemo(() => (open() ? searchProducts(words()) : Promise.resolve([])));
  return (
    <div class="commerce-input" role="group" aria-label={props.label}>
      <Loading fallback={<p class="cms-muted">Looking it up…</p>}>
        <Show when={current()[0]} fallback={<p class="cms-muted">{typeof props.value === "string" && props.value ? `Not in the catalog: ${props.value}` : "No product chosen"}</p>}>
          {(item) => (
            <p class="commerce-input-current">
              <strong>{item().title}</strong> <span class="cms-muted">{money(item().price)}</span>{" "}
              <Badge tone={inStock(item()) > 0 ? "success" : "danger"}>{inStock(item()) > 0 ? `${inStock(item())} in stock` : "Sold out"}</Badge>
            </p>
          )}
        </Show>
      </Loading>
      <Button size="sm" aria-expanded={open() ? "true" : "false"} onClick={() => setOpen(!open())}>
        {props.value ? "Change…" : "Choose from the catalog…"}
      </Button>
      <Show when={open()}>
        <Input type="search" aria-label="Search the catalog" placeholder="Search the catalog" leading={<Icon icon={Search} size="sm" />} value={words()} onInput={(event) => setWords(event.currentTarget.value)} />
        <Loading fallback={<p class="cms-muted">Searching…</p>}>
          <ul class="commerce-input-results" role="listbox" aria-label="Catalog">
            <For each={results()} fallback={<li class="cms-muted">Nothing matches</li>}>
              {(item) => (
                <li role="presentation">
                  <button
                    type="button"
                    role="option"
                    class="commerce-input-option"
                    aria-selected={props.value === item.id ? "true" : "false"}
                    onClick={() => {
                      props.onChange(item.id);
                      setOpen(false);
                    }}
                  >
                    <span>{item.title}</span>
                    <span class="cms-muted">
                      {money(item.price)} · {inStock(item) > 0 ? `${inStock(item)} in stock` : "sold out"}
                    </span>
                  </button>
                </li>
              )}
            </For>
          </ul>
        </Loading>
      </Show>
    </div>
  );
}
