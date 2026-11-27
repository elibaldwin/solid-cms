import { regionOfFragment, type CmsConfig, type RefPreview } from "@cms/core";
import { Badge, Button, IconButton, Input, Icon, SegmentedControl, fullText } from "@cms/ui";
import { RefCards } from "./RefCards";
import { ArrowDown, ArrowUp, Search, X } from "@cms/ui/icons";
import { For, Loading, Show, createEffect, createMemo, createSignal, createStore } from "solid-js";
import type { EditorApi, EntrySummary } from "../api";
import { typeIcon } from "../shell/icons";
import { typeLabel } from "../shell/labels";

/** An entry as a picker lists it: its image, or else its type's icon, or nothing at all; never an empty box (ED-2). */
function Result(props: { config: CmsConfig; entry: EntrySummary }) {
  return (
    <>
      <Show when={props.entry.image} fallback={<Show when={typeIcon(props.config, props.entry.type)}>{(icon) => <Icon icon={icon()} class="cms-ref-icon" />}</Show>}>
        <img class="cms-ref-thumb" src={props.entry.image} alt="" />
      </Show>
      <span class="cms-ref-text">
        <span class="cms-ref-label">{props.entry.label}</span>
        <span class="cms-ref-detail" ref={fullText()}>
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
  /** The search box's name, where listing the types would run long. */
  searchLabel?: string | undefined;
  /** Candidates drawn as the component that will draw the chosen one (INPUT-5); a list of text otherwise. */
  preview?: RefPreview | undefined;
}) {
  const [view, setView] = createSignal<"cards" | "list">("cards");
  const [query, setQuery] = createSignal("");
  const [open, setOpen] = createSignal(false);
  const results = createMemo(() => props.api.searchEntries(props.types, query()));
  // The chosen entries, looked up by id as they arrive: a search stops at its first page of results. The lookup is kept
  // off the value's reactive path, so a change to the value is never held back until it answers.
  const [known, setKnown] = createStore<Record<string, EntrySummary | null>>({});
  const asked = new Set<string>();
  createEffect(
    () => props.value.filter((id) => !asked.has(id)),
    (missing) => {
      if (missing.length === 0) return;
      for (const id of missing) asked.add(id);
      void props.api.summarizeEntries(missing).then((found) =>
        setKnown((draft) => {
          for (const id of missing) draft[id] = found.find((entry) => entry.id === id) ?? null;
        }),
      );
    },
  );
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
  // A layout region's fragment is the layout's, never content to point at (LAYOUT-1).
  const candidates = () => results().filter((entry) => (!props.many || !props.value.includes(entry.id)) && !regionOfFragment(props.config, entry.id));
  const kinds = () => props.types.map((type) => typeLabel(props.config, type).toLowerCase()).join(", ");
  const searchLabel = () => props.searchLabel ?? `Search ${kinds()}`;

  return (
    <div class="cms-ref" role="group" aria-label={props.label}>
      <ul class="cms-ref-chosen">
        <For each={props.value} fallback={<li class="cms-ref-none cms-muted">Nothing chosen</li>}>
          {(id, index) => (
            <li class="cms-ref-item">
              <Show when={known[id]} fallback={<span class="cms-ref-label">{known[id] === null ? "Unknown entry" : "Loading…"}</span>}>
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
                  label={`Remove ${known[id]?.label ?? "entry"}`}
                  onClick={() => props.onChange(props.value.filter((_other, at) => at !== index()))}
                />
              </span>
            </li>
          )}
        </For>
      </ul>
      <Button size="sm" aria-expanded={open() ? "true" : "false"} onClick={() => setOpen(!open())}>
        {props.many ? "Add…" : props.value.length > 0 ? "Change…" : "Choose…"}
      </Button>
      <Show when={open()}>
        <div class="cms-ref-search">
          <Input type="search" aria-label={searchLabel()} placeholder={searchLabel()} leading={<Icon icon={Search} size="sm" />} value={query()} onInput={(event) => setQuery(event.currentTarget.value)} />
          <Show when={props.preview}>
            <SegmentedControl
              size="sm"
              label="Show the results"
              value={view()}
              onChange={setView}
              options={[
                { value: "cards", label: "As cards" },
                { value: "list", label: "As a list" },
              ]}
            />
          </Show>
          <Loading fallback={<p class="cms-muted">Searching…</p>}>
            <Show when={props.preview && view() === "cards" ? props.preview : undefined}>
              {(preview) => <RefCards api={props.api} preview={preview()} entries={candidates()} label={`Results for ${props.label}`} onPick={pick} />}
            </Show>
            <ul class="cms-ref-results" role="listbox" aria-label="Results" hidden={props.preview !== undefined && view() === "cards"}>
              <For each={candidates()} fallback={<li class="cms-ref-none cms-muted">No matches</li>}>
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
