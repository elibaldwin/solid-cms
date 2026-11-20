import { createSignal } from "solid-js";

export default function ProductCarousel(props: { products: { name: string; price: number }[]; class?: string; id?: string }) {
  const [index, setIndex] = createSignal(0);
  const step = (by: number) => setIndex((current) => (current + by + props.products.length) % props.products.length);
  return (
    <div id={props.id} class={props.class} role="group" aria-label="Featured products">
      <button type="button" onClick={() => step(-1)}>
        Previous
      </button>
      <output>
        {props.products[index()]?.name} — ${props.products[index()]?.price.toFixed(2)}
      </output>
      <button type="button" onClick={() => step(1)}>
        Next
      </button>
    </div>
  );
}
