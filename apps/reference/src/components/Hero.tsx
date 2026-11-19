import { editable } from "@cms/solid/edit";
import { Show } from "solid-js";

export default function Hero(props: { title: string; subtitle?: string; class?: string }) {
  return (
    <header class={props.class}>
      <h1 data-cms-edit={editable("title")}>{props.title}</h1>
      <Show when={props.subtitle}>
        <p data-cms-edit={editable("subtitle")}>{props.subtitle}</p>
      </Show>
    </header>
  );
}
