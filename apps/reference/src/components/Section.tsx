import { editable } from "@cms/solid/edit";
import type { JSX } from "@solidjs/web";
import { Match, Show, Switch } from "solid-js";

export default function Section(props: { heading?: string; element?: string; children: JSX.Element; id?: string; class?: string }) {
  const content = () => (
    <>
      <Show when={props.heading}>
        <h2 data-cms-edit={editable("heading")}>{props.heading}</h2>
      </Show>
      {props.children}
    </>
  );
  return (
    <Switch
      fallback={
        <section id={props.id} class={props.class}>
          {content()}
        </section>
      }
    >
      <Match when={props.element === "article"}>
        <article id={props.id} class={props.class}>
          {content()}
        </article>
      </Match>
      <Match when={props.element === "div"}>
        <div id={props.id} class={props.class}>
          {content()}
        </div>
      </Match>
    </Switch>
  );
}
