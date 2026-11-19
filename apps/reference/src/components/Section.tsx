import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";

export default function Section(props: { heading?: string; children: JSX.Element; class?: string }) {
  return (
    <section class={props.class}>
      <Show when={props.heading}>
        <h2>{props.heading}</h2>
      </Show>
      {props.children}
    </section>
  );
}
