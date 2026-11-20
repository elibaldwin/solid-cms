import { Show } from "solid-js";

export default function PullQuote(props: { quote: string; by?: string; class?: string; id?: string }) {
  return (
    <figure id={props.id} class={["ledger-quote", props.class]}>
      <blockquote>{props.quote}</blockquote>
      <Show when={props.by}>
        <figcaption>{props.by}</figcaption>
      </Show>
    </figure>
  );
}
