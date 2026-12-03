import { useSelected } from "@cms/solid/edit";
import type { JSX } from "@solidjs/web";
import { For, Repeat, createEffect, createMemo, createSignal } from "solid-js";

export default function Tabs(props: { labels: string[]; panels: JSX.Element[]; class?: string; id?: string }) {
  const [active, setActive] = createSignal(0);
  // Read once: each place that reads a slot draws it again.
  const panels = createMemo(() => props.panels);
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
      <Repeat count={panels().length}>
        {(index) => {
          let panel: HTMLDivElement | undefined;
          // In the editor, the panel that holds the selected block is shown (SHEET-2).
          const holds = useSelected(() => panel);
          createEffect(holds, (yes) => {
            if (yes) setActive(index);
          });
          return (
            <div ref={(element) => (panel = element)} role="tabpanel" hidden={active() !== index}>
              {panels()[index]}
            </div>
          );
        }}
      </Repeat>
    </div>
  );
}
