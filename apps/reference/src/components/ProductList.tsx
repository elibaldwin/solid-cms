import { editable } from "@cms/solid/edit";
import { For, Show } from "solid-js";

interface Product {
  id: string;
  name: string;
  price: number;
}

export default function ProductList(props: { heading?: string; products: { items: Product[]; total: number }; class?: string; id?: string }) {
  return (
    <section id={props.id} class={props.class}>
      <Show when={props.heading}>
        <h2 data-cms-edit={editable("heading")}>{props.heading}</h2>
      </Show>
      <Show when={props.products.items.length > 0} fallback={<p>Nothing here yet.</p>}>
        <ul>
          <For each={props.products.items}>{(product) => <li>{`${product.name}, $${product.price.toFixed(2)}`}</li>}</For>
        </ul>
      </Show>
    </section>
  );
}
