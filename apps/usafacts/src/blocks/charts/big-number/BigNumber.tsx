import { Show } from "solid-js";

const NBSP = String.fromCharCode(160);
/** Words in brackets stay on one line: "(2.3 million people)". */
const keepBrackets = (sentence: string) => sentence.replace(/\((.*?)\)/g, (_, inner: string) => `(${inner.replaceAll(" ", NBSP)})`);

/** A number set large, with its unit, what it counts above it, and a sentence under it. */
export default function BigNumber(props: { context?: string; value?: string; unit?: string; sentence?: string; id?: string; class?: string }) {
  return (
    <div id={props.id} class={["uf-big-number", props.class]}>
      <Show when={props.context}>
        <div class="uf-big-number-context">{props.context}</div>
      </Show>
      <p class="uf-big-number-value display-0">
        {props.value}
        <Show when={props.unit}>
          <span class="uf-big-number-unit display-2">{props.unit}</span>
        </Show>
      </p>
      <Show when={props.sentence}>
        <div class="uf-big-number-sentence">{keepBrackets(props.sentence!)}</div>
      </Show>
    </div>
  );
}
