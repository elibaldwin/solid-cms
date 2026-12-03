import { createSignal, onSettled } from "solid-js";

/** A second island given the same value the page holds once (ISLAND-2): a button that counts the names. */
export default function LabCount(props: { names: string[] }) {
  const [counted, setCounted] = createSignal<number>();
  const [ready, setReady] = createSignal(false);
  onSettled(() => void setReady(true));
  return (
    <p class="lab-count" data-ready={ready() ? "" : undefined}>
      <button type="button" onClick={() => setCounted(props.names.length)}>
        Count the names
      </button>
      <output>{counted() === undefined ? "" : `${counted()} names`}</output>
    </p>
  );
}
