import { Dialog, Input, Icon } from "@cms/ui";
import { Search } from "@cms/ui/icons";
import { For, Show, createEffect, createMemo, createSignal } from "solid-js";

/** Something the palette can do. */
export interface Command {
  id: string;
  label: string;
  /** What kind of command it is, shown beside it: "Go to", "Insert", "Preview", "Action". */
  group: string;
  /** Other words it is found by. */
  keywords?: string;
  shortcut?: string;
  run(): void;
}

/** Every word of the query, in the label, group or keywords, in any order. */
const matches = (command: Command, query: string) => {
  const text = `${command.label} ${command.group} ${command.keywords ?? ""}`.toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => text.includes(word));
};

/** ⌘K: find a command by typing a few letters of it, and run it with Enter or a click. */
export function CommandPalette(props: { open: boolean; commands: () => Command[]; onClose: () => void }) {
  const [query, setQuery] = createSignal("");
  const [active, setActive] = createSignal(0);
  const shown = createMemo(() => (props.open ? props.commands().filter((command) => matches(command, query())).slice(0, 50) : []));
  createEffect(
    () => props.open,
    (open) => {
      if (!open) return;
      setQuery("");
      setActive(0);
    },
  );
  const run = (command: Command | undefined) => {
    if (!command) return;
    props.onClose();
    // After the dialog has closed, so focus can go where the command takes it.
    requestAnimationFrame(() => command.run());
  };
  const onKey = (event: KeyboardEvent) => {
    const count = shown().length;
    if (event.key === "ArrowDown") setActive((active() + 1) % Math.max(count, 1));
    else if (event.key === "ArrowUp") setActive((active() - 1 + Math.max(count, 1)) % Math.max(count, 1));
    else if (event.key === "Enter") run(shown()[active()]);
    // A search field's own Escape would only clear what was typed.
    else if (event.key === "Escape") props.onClose();
    else return;
    event.preventDefault();
  };
  const optionId = (index: number) => `cms-command-${index}`;
  return (
    <Dialog open={props.open} onClose={props.onClose} title="Commands" size="md">
      <div class="cms-palette">
        <Input
          type="search"
          role="combobox"
          aria-label="Search commands"
          aria-expanded="true"
          aria-controls="cms-command-list"
          aria-activedescendant={shown().length > 0 ? optionId(active()) : undefined}
          placeholder="Go to a page, insert a block, switch the preview…"
          leading={<Icon icon={Search} size="sm" />}
          value={query()}
          autofocus
          onInput={(event) => {
            setQuery(event.currentTarget.value);
            setActive(0);
          }}
          onKeyDown={onKey}
        />
        <ul class="cms-palette-list" id="cms-command-list" role="listbox" aria-label="Commands">
          <For each={shown()} fallback={<li class="cms-muted cms-palette-empty">Nothing matches.</li>}>
            {(command, index) => (
              <li
                id={optionId(index())}
                role="option"
                class="cms-palette-option"
                aria-selected={index() === active() ? "true" : "false"}
                onPointerMove={() => setActive(index())}
                onClick={() => run(command)}
              >
                <span class="cms-palette-group">{command.group}</span>
                <span class="cms-palette-label">{command.label}</span>
                <Show when={command.shortcut}>{(keys) => <kbd>{keys()}</kbd>}</Show>
              </li>
            )}
          </For>
        </ul>
      </div>
    </Dialog>
  );
}

/** The keys that do something, for the `?` overlay. */
export const SHORTCUTS: readonly { keys: string; does: string }[] = [
  { keys: "⌘K", does: "Open the command palette" },
  { keys: "?", does: "Show these shortcuts" },
  { keys: "⌘Z", does: "Undo" },
  { keys: "⇧⌘Z or ⌘Y", does: "Redo" },
  { keys: "⌘D", does: "Duplicate the selected block" },
  { keys: "⌘C", does: "Copy the selected block" },
  { keys: "⌘V", does: "Paste after the selected block" },
  { keys: "Delete", does: "Delete the selected block" },
  { keys: "Escape", does: "Clear the selection, or close a dialog" },
  { keys: "Shift-click", does: "Select a run of sibling blocks" },
];

/** `?`: every keyboard shortcut on one screen. */
export function ShortcutsDialog(props: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={props.open} onClose={props.onClose} title="Keyboard shortcuts" size="sm" description="⌘ is Ctrl on Windows and Linux.">
      <dl class="cms-shortcuts">
        <For each={SHORTCUTS}>
          {(shortcut) => (
            <>
              <dt>
                <kbd>{shortcut.keys}</kbd>
              </dt>
              <dd>{shortcut.does}</dd>
            </>
          )}
        </For>
      </dl>
    </Dialog>
  );
}
