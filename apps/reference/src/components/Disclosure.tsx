import { Show, createSignal } from "solid-js";

export default function Disclosure(props: { summary: string; details: string }) {
  const [open, setOpen] = createSignal(false);
  const [clicks, setClicks] = createSignal(0);
  return (
    <>
      <button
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
