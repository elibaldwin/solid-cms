import { regionOfFragment, type CmsConfig } from "@cms/core";
import { Badge, Button, IconButton, Input, Icon } from "@cms/ui";
import { ArrowDown, ArrowUp, Search, X } from "@cms/ui/icons";
import { For, Loading, Show, createMemo, createSignal } from "solid-js";
import type { EditorApi, EntrySummary } from "../api";
import { typeLabel } from "../shell/labels";

function Result(props: { config: CmsConfig; entry: EntrySummary }) {
  return (
    <>
      <Show when={props.entry.image} fallback={<span class="cms-ref-thumb" aria-hidden="true" />}>
        <img class="cms-ref-thumb" src={props.entry.image} alt="" />
      </Show>
      <span class="cms-ref-text">
        <span class="cms-ref-label">{props.entry.label}</span>
        <span class="cms-ref-detail">
          {typeLabel(props.config, props.entry.type).toLowerCase()}
          {props.entry.detail ? ` · ${props.entry.detail}` : ""}
        </span>
      </span>
      <Show when={!props.entry.published}>
        <Badge>Draft</Badge>
      </Show>
    </>
  );
}

/**
 * Chooses entries of the allowed types: a search box, and results that show enough of each entry to recognize it.
 * With `many`, it keeps an ordered list; otherwise picking replaces the single value.
 */
export function RefPicker(props: {
  config: CmsConfig;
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
  const kinds = () => props.types.map((type) => typeLabel(props.config, type).toLowerCase()).join(", ");

  return (
    <div class="cms-ref" role="group" aria-label={props.label}>
      <Loading fallback={<p class="cms-muted">Loading…</p>}>
        <ul class="cms-ref-chosen">
          <For each={props.value} fallback={<li class="cms-ref-none cms-muted">Nothing chosen</li>}>
            {(id, index) => (
              <li class="cms-ref-item">
                <Show when={everything().find((entry) => entry.id === id)} fallback={<span class="cms-ref-label">Unknown entry</span>}>
                  {(entry) => <Result config={props.config} entry={entry()} />}
                </Show>
                <span class="cms-ref-actions">
                  <Show when={props.many}>
                    <IconButton icon={ArrowUp} size="sm" label="Move up" disabled={index() === 0} onClick={() => props.onChange(moved(index(), -1))} />
                    <IconButton icon={ArrowDown} size="sm" label="Move down" disabled={index() === props.value.length - 1} onClick={() => props.onChange(moved(index(), 1))} />
                  </Show>
                  <IconButton
                    icon={X}
                    size="sm"
                    label={`Remove ${everything().find((entry) => entry.id === id)?.label ?? "entry"}`}
                    onClick={() => props.onChange(props.value.filter((_other, at) => at !== index()))}
                  />
                </span>
              </li>
            )}
          </For>
        </ul>
      </Loading>
      <Button size="sm" aria-expanded={open() ? "true" : "false"} onClick={() => setOpen(!open())}>
        {props.many ? "Add…" : props.value.length > 0 ? "Change…" : "Choose…"}
      </Button>
      <Show when={open()}>
        <div class="cms-ref-search">
          <Input type="search" aria-label={`Search ${kinds()}`} placeholder={`Search ${kinds()}`} leading={<Icon icon={Search} size="sm" />} value={query()} onInput={(event) => setQuery(event.currentTarget.value)} />
          <Loading fallback={<p class="cms-muted">Searching…</p>}>
            <ul class="cms-ref-results" role="listbox" aria-label="Results">
              {/* A layout region's fragment is the layout's, never content to point at (LAYOUT-1). */}
              <For each={results().filter((entry) => (!props.many || !props.value.includes(entry.id)) && !regionOfFragment(props.config, entry.id))} fallback={<li class="cms-ref-none cms-muted">No matches</li>}>
                {(entry) => (
                  <li role="presentation">
                    <button type="button" class="cms-ref-option" role="option" aria-selected={props.value.includes(entry.id) ? "true" : "false"} onClick={() => pick(entry.id)}>
                      <Result config={props.config} entry={entry} />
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
