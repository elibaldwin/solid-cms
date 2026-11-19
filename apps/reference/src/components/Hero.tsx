import { Show } from "solid-js";

export default function Hero(props: { title: string; subtitle?: string; class?: string }) {
  return (
    <header class={props.class}>
      <h1>{props.title}</h1>
      <Show when={props.subtitle}>
        <p>{props.subtitle}</p>
      </Show>
    </header>
  );
}
