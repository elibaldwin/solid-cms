import { Show, createSignal } from "solid-js";

/** A button that shows more below it: two roots, of which the button carries the block's class and anchor. */
export default function Disclosure(props: { summary: string; details: string; id?: string; class?: string }) {
  const [open, setOpen] = createSignal(false);
  const [clicks, setClicks] = createSignal(0);
  return (
    <>
      <button
        id={props.id}
        class={props.class}
        type="button"
        aria-expanded={open() ? "true" : "false"}
        data-clicks={clicks()}
        onClick={() => {
          setOpen((value) => !value);
          setClicks((count) => count + 1);
        }}
      >
        {props.summary}
      </button>
      <Show when={open()}>
        <p>{props.details}</p>
      </Show>
    </>
  );
}
