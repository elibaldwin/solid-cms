import { editable } from "@cms/solid/edit";
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";

export default function Section(props: { heading?: string; children: JSX.Element; class?: string }) {
  return (
    <section class={props.class}>
      <Show when={props.heading}>
        <h2 data-cms-edit={editable("heading")}>{props.heading}</h2>
      </Show>
      {props.children}
    </section>
  );
}
