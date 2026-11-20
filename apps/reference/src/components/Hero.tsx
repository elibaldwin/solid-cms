import { editable } from "@cms/solid/edit";
import { Show } from "solid-js";

export default function Hero(props: { title: string; subtitle?: string; accent?: string; class?: string; id?: string }) {
  return (
    <header id={props.id} class={props.class} style={props.accent ? { "border-left": `6px solid ${props.accent}` } : undefined}>
      <h1 data-cms-edit={editable("title")}>{props.title}</h1>
      <Show when={props.subtitle}>
        <p data-cms-edit={editable("subtitle")}>{props.subtitle}</p>
      </Show>
    </header>
  );
}
