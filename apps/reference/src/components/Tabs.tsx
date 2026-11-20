import type { JSX } from "@solidjs/web";
import { For, Repeat, createSignal } from "solid-js";

export default function Tabs(props: { labels: string[]; panels: JSX.Element[]; class?: string; id?: string }) {
  const [active, setActive] = createSignal(0);
  return (
    <div id={props.id} class={props.class}>
      <div role="tablist">
        <For each={props.labels}>
          {(label, index) => (
            <button type="button" role="tab" aria-selected={active() === index() ? "true" : "false"} onClick={() => setActive(index())}>
              {label}
            </button>
          )}
        </For>
      </div>
      <Repeat count={props.panels.length}>
        {(index) => (
          <div role="tabpanel" hidden={active() !== index}>
            {props.panels[index]}
          </div>
        )}
      </Repeat>
    </div>
  );
}
