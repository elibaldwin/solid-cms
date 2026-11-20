import { For } from "solid-js";

/** The facts of a story at a glance: dates, figures, what happens next. */
export default function Factbox(props: { title: string; facts: string[]; class?: string }) {
  return (
    <aside class={["ledger-factbox", props.class]}>
      <h2>{props.title}</h2>
      <ul>
        <For each={props.facts}>{(fact) => <li>{fact}</li>}</For>
      </ul>
    </aside>
  );
}
