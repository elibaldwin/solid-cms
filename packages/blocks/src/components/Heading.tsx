import { editable } from "@cms/solid/edit";
import { Match, Switch } from "solid-js";

export default function Heading(props: { text: string; level?: string; class?: string; id?: string }) {
  return (
    <Switch
      fallback={
        <h2 id={props.id} class={props.class} data-cms-edit={editable("text")}>
          {props.text}
        </h2>
      }
    >
      <Match when={props.level === "1"}>
        <h1 id={props.id} class={props.class} data-cms-edit={editable("text")}>
          {props.text}
        </h1>
      </Match>
      <Match when={props.level === "3"}>
        <h3 id={props.id} class={props.class} data-cms-edit={editable("text")}>
          {props.text}
        </h3>
      </Match>
      <Match when={props.level === "4"}>
        <h4 id={props.id} class={props.class} data-cms-edit={editable("text")}>
          {props.text}
        </h4>
      </Match>
      <Match when={props.level === "5"}>
        <h5 id={props.id} class={props.class} data-cms-edit={editable("text")}>
          {props.text}
        </h5>
      </Match>
      <Match when={props.level === "6"}>
        <h6 id={props.id} class={props.class} data-cms-edit={editable("text")}>
          {props.text}
        </h6>
      </Match>
    </Switch>
  );
}
