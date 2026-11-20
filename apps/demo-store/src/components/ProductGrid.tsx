import { editable } from "@cms/solid/edit";
import { For, Show } from "solid-js";
import type { ProductTeaser } from "./product";
import ProductCard from "./ProductCard";

/** Products an editor picked, in the order they picked them. */
export default function ProductGrid(props: { heading?: string; products?: ProductTeaser[]; class?: string; id?: string }) {
  return (
    <section id={props.id} class={["fern-products", props.class]}>
      <Show when={props.heading}>
        <h2 data-cms-edit={editable("heading")}>{props.heading}</h2>
      </Show>
      <ul class="fern-grid">
        <For each={props.products ?? []}>{(product) => <li><ProductCard product={product} /></li>}</For>
      </ul>
    </section>
  );
}
