import { Show } from "solid-js";

interface Product {
  name: string;
  price: number;
  image?: { url: string; width?: number; height?: number; alt?: string };
  category?: { name: string };
}

export default function ProductCard(props: { product: Product; showPrice: boolean; class?: string; id?: string }) {
  return (
    <article id={props.id} class={props.class}>
      <Show when={props.product.image}>
        {(image) => <img src={image().url} width={image().width} height={image().height} alt={image().alt ?? ""} />}
      </Show>
      <h3>{props.product.name}</h3>
      <Show when={props.product.category}>{(category) => <p>{category().name}</p>}</Show>
      <Show when={props.showPrice}>
        <p>${props.product.price.toFixed(2)}</p>
      </Show>
    </article>
  );
}
