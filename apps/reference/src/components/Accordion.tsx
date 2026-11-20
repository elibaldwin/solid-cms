import { For, createSignal } from "solid-js";

export default function Accordion(props: { items: { title: string; body: string }[]; class?: string; id?: string }) {
  const [open, setOpen] = createSignal(-1);
  return (
    <div id={props.id} class={props.class}>
      <For each={props.items}>
        {(item, index) => (
          <div>
            <button type="button" aria-expanded={open() === index() ? "true" : "false"} onClick={() => setOpen((current) => (current === index() ? -1 : index()))}>
              {item.title}
            </button>
            <p hidden={open() !== index()}>{item.body}</p>
          </div>
        )}
      </For>
    </div>
  );
}
