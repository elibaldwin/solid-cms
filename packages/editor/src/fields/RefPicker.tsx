import { For, Loading, Show, createMemo, createSignal } from "solid-js";
import type { EditorApi, EntrySummary } from "../api";

function Result(props: { entry: EntrySummary }) {
  return (
    <>
      <Show when={props.entry.image}>
        <img src={props.entry.image} alt="" width="32" height="24" />
      </Show>
      <span class="cms-ref-label">{props.entry.label}</span>
      <small>
        {props.entry.type}
        {props.entry.detail ? ` · ${props.entry.detail}` : ""}
        {props.entry.published ? "" : " · draft"}
      </small>
    </>
  );
}

/**
 * Chooses entries of the allowed types: a search box, and results that show enough of each entry to recognize it.
 * With `many`, it keeps an ordered list; otherwise picking replaces the single value.
 */
export function RefPicker(props: {
  api: EditorApi;
  label: string;
  types: string[];
  many: boolean;
  value: string[];
  onChange: (ids: string[]) => void;
}) {
  const [query, setQuery] = createSignal("");
  const [open, setOpen] = createSignal(false);
  const results = createMemo(() => props.api.searchEntries(props.types, query()));
  // Labels for the current selection come from an unfiltered search of the same types.
  const everything = createMemo(() => props.api.searchEntries(props.types, ""));
  const pick = (id: string) => {
    props.onChange(props.many ? [...props.value, id] : [id]);
    if (!props.many) setOpen(false);
  };
  const moved = (index: number, by: number) => {
    const next = [...props.value];
    const [item] = next.splice(index, 1);
    next.splice(index + by, 0, item!);
    return next;
  };

  return (
    <div class="cms-ref" role="group" aria-label={props.label}>
      <Loading fallback={<small>Loading…</small>}>
        <ul class="cms-ref-chosen">
          <For each={props.value} fallback={<li class="cms-empty">Nothing chosen</li>}>
            {(id, index) => (
              <li>
                <Show when={everything().find((entry) => entry.id === id)} fallback={<span class="cms-ref-label">{id}</span>}>
                  {(entry) => <Result entry={entry()} />}
                </Show>
                <Show when={props.many}>
                  <button type="button" aria-label="Move up" disabled={index() === 0} onClick={() => props.onChange(moved(index(), -1))}>
                    ↑
                  </button>
                  <button type="button" aria-label="Move down" disabled={index() === props.value.length - 1} onClick={() => props.onChange(moved(index(), 1))}>
                    ↓
                  </button>
                </Show>
                <button type="button" aria-label={`Remove ${id}`} onClick={() => props.onChange(props.value.filter((_other, at) => at !== index()))}>
                  ×
                </button>
              </li>
            )}
          </For>
        </ul>
      </Loading>
      <button type="button" class="cms-ref-open" aria-expanded={open() ? "true" : "false"} onClick={() => setOpen(!open())}>
        {props.many ? "Add…" : props.value.length > 0 ? "Change…" : "Choose…"}
      </button>
      <Show when={open()}>
        <div class="cms-ref-search">
          <input type="search" aria-label={`Search ${props.types.join(", ")}`} placeholder="Search" value={query()} onInput={(event) => setQuery(event.currentTarget.value)} />
          <Loading fallback={<small>Searching…</small>}>
            <ul role="listbox" aria-label="Results">
              <For each={results().filter((entry) => !props.many || !props.value.includes(entry.id))} fallback={<li class="cms-empty">No matches</li>}>
                {(entry) => (
                  <li>
                    <button type="button" role="option" aria-selected={props.value.includes(entry.id) ? "true" : "false"} onClick={() => pick(entry.id)}>
                      <Result entry={entry} />
                    </button>
                  </li>
                )}
              </For>
            </ul>
          </Loading>
        </div>
      </Show>
    </div>
  );
}
