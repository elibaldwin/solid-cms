import type { JSX } from "@solidjs/web";
import { createSignal, onSettled } from "solid-js";

/** A page island with static children (ISLAND-1) and a value the page holds once (ISLAND-2): a field that counts the names matching it, over the first names drawn as plain HTML. */
export default function LabFilter(props: { names: string[]; children?: JSX.Element }) {
  const [query, setQuery] = createSignal("");
  const [ready, setReady] = createSignal(false);
  onSettled(() => void setReady(true));
  const matches = () => props.names.filter((name) => name.toLowerCase().includes(query().toLowerCase())).length;
  return (
    <div class="lab-filter" data-ready={ready() ? "" : undefined}>
      <input aria-label="Filter the names" autocomplete="off" onInput={(event) => setQuery(event.currentTarget.value)} />
      <output class="lab-matches">{query() ? `${matches()} match` : ""}</output>
      <div class="lab-children" hidden={query() !== ""}>
        {props.children}
      </div>
    </div>
  );
}
