export default function ProductCard(props: { name: string; price: number; class?: string }) {
  return (
    <article class={props.class}>
      <h3>{props.name}</h3>
      <p>${props.price.toFixed(2)}</p>
    </article>
  );
}
