import { createSignal } from "solid-js";

/** Builder's sample counter, from its demo page: the count, with buttons to take one off or add one. An island. */
export default function Counter(props: { initialCount?: number; id?: string; class?: string }) {
  const [change, setChange] = createSignal(0);
  const count = () => (typeof props.initialCount === "number" ? props.initialCount : 0) + change();
  return (
    <div id={props.id} class={["uf-counter", props.class]}>
      <button type="button" class="uf-counter-step display-4" aria-label="Take one off" onClick={() => setChange((value) => value - 1)}>
        −
      </button>
      <output class="uf-counter-count display-2" aria-live="polite">
        {count()}
      </output>
      <button type="button" class="uf-counter-step display-4" aria-label="Add one" onClick={() => setChange((value) => value + 1)}>
        +
      </button>
    </div>
  );
}
