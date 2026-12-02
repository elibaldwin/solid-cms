import type { CmsConfig } from "@cms/core";
import { Badge, Button, Icon, IconButton, fullText, tooltip } from "@cms/ui";
import { ArrowDown, ArrowUp, SquareArrowOutUpRight, X } from "@cms/ui/icons";
import { For, Show, createEffect, createSignal, createStore } from "solid-js";
import type { EditorApi, EntrySummary } from "../api";
import { useEnv } from "../shell/env";
import { typeIcon } from "../shell/icons";
import { entryHref, typeLabel } from "../shell/labels";
import { EntryPickerDialog } from "./EntryPicker";

/** A chosen entry: its image, or else its type's icon, or nothing at all, never an empty box (ED-2); its name and second line (CHOOSE-4). */
function Chosen(props: { config: CmsConfig; entry: EntrySummary }) {
  return (
    <>
      <Show when={props.entry.image} fallback={<Show when={typeIcon(props.config, props.entry.type)}>{(icon) => <Icon icon={icon()} class="cms-ref-icon" />}</Show>}>
        <img class="cms-ref-thumb" src={props.entry.image} alt="" />
      </Show>
      <span class="cms-ref-text">
        <span class="cms-ref-label" ref={fullText()}>
          {props.entry.label}
        </span>
        <span class="cms-ref-detail" ref={fullText()}>
          {typeLabel(props.config, props.entry.type)}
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
 * What a reference holds, with a button that opens the entry picker (CHOOSE-1). With `many`, it keeps an ordered list;
 * otherwise a choice replaces the one value.
 */
export function RefPicker(props: { config: CmsConfig; api: EditorApi; label: string; types: string[]; many: boolean; value: string[]; onChange: (ids: string[]) => void; /** The dialog's title, where the label doesn't make one. */ title?: string }) {
  const env = useEnv();
  const [open, setOpen] = createSignal(false);
  // The chosen entries, looked up by id as they arrive. The lookup is kept off the value's reactive path, so a change
  // to the value is never held back until it answers.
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
  const moved = (index: number, by: number) => {
    const next = [...props.value];
    const [item] = next.splice(index, 1);
    next.splice(index + by, 0, item!);
    return next;
  };
  // The ones kept keep their order; the newly ticked come after them.
  const chosen = (ids: string[]) => (props.many ? [...props.value.filter((id) => ids.includes(id)), ...ids.filter((id) => !props.value.includes(id))] : ids);

  return (
    <div class="cms-ref" role="group" aria-label={props.label}>
      <ul class="cms-ref-chosen">
        <For each={props.value} fallback={<li class="cms-ref-none cms-muted">Nothing chosen</li>}>
          {(id, index) => (
            <li class="cms-ref-item">
              <Show when={known[id]} fallback={<span class="cms-ref-label">{known[id] === null ? "Unknown entry" : "Loading…"}</span>}>
                {(entry) => <Chosen config={props.config} entry={entry()} />}
              </Show>
              <span class="cms-ref-actions">
                <Show when={known[id]}>
                  {(entry) => (
                    <a class="cms-icon-button" data-size="sm" data-variant="ghost" aria-label={`Open ${entry().label}`} ref={tooltip(() => `Open ${entry().label}`)} {...env.router.link(entryHref(env.config, env.basePath, entry().type, id))}>
                      <Icon icon={SquareArrowOutUpRight} size="sm" />
                    </a>
                  )}
                </Show>
                <Show when={props.many}>
                  <IconButton icon={ArrowUp} size="sm" label="Move up" disabled={index() === 0} onClick={() => props.onChange(moved(index(), -1))} />
                  <IconButton icon={ArrowDown} size="sm" label="Move down" disabled={index() === props.value.length - 1} onClick={() => props.onChange(moved(index(), 1))} />
                </Show>
                <IconButton icon={X} size="sm" label={`Remove ${known[id]?.label ?? "entry"}`} onClick={() => props.onChange(props.value.filter((_other, at) => at !== index()))} />
              </span>
            </li>
          )}
        </For>
      </ul>
      <Button size="sm" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {props.many ? "Choose…" : props.value.length > 0 ? "Change…" : "Choose…"}
      </Button>
      <EntryPickerDialog
        config={props.config}
        api={props.api}
        open={open()}
        title={props.title ?? `Choose ${props.many ? "" : "a "}${props.label.toLowerCase()}`}
        types={props.types}
        many={props.many}
        value={props.value}
        onClose={() => setOpen(false)}
        onChoose={(ids) => props.onChange(chosen(ids))}
      />
    </div>
  );
}
