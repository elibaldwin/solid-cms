import { Dialog, Input, Icon } from "@cms/ui";
import { Search } from "@cms/ui/icons";
import { For, Show, createEffect, createMemo, createSignal } from "solid-js";
import { SHORTCUTS } from "./keys";

/** Something the palette can do. */
export interface Command {
  id: string;
  label: string;
  /** What kind of command it is, shown beside it: "Go to", "Insert", "Preview", "Action". */
  group: string;
  /** Other words it is found by. */
  keywords?: string;
  /** Said after the label, quieter: the group a type is listed under, say. */
  detail?: string;
  shortcut?: string;
  run(): void;
}

/** Every word of the query, in the label, group or keywords, in any order. */
const matches = (command: Command, query: string) => {
  const text = `${command.label} ${command.group} ${command.detail ?? ""} ${command.keywords ?? ""}`.toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => text.includes(word));
};

const ARTICLES = new Set(["the", "a", "an"]);
const wordsOf = (text: string) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/**
 * RANK-1: how well a command's label answers the query, best first: the label is the words typed, starts with them,
 * has a word starting with each, holds them; then a match found only in its address, type or keywords.
 */
export function rank(label: string, query: string): number {
  const typed = wordsOf(query);
  const named = wordsOf(label);
  if (typed.length === 0) return 0;
  // "The Viz Lab" is what "viz lab" names.
  const bare = ARTICLES.has(named[0] ?? "") && !ARTICLES.has(typed[0] ?? "") ? named.slice(1) : named;
  if (bare.join(" ") === typed.join(" ")) return 0;
  if (bare.join(" ").startsWith(typed.join(" "))) return 1;
  if (typed.every((word) => named.some((each) => each.startsWith(word)))) return 2;
  const text = label.toLowerCase();
  if (typed.every((word) => text.includes(word))) return 3;
  return 4;
}

/** The commands that match, best first; those that rank alike keep their order. */
export function ranked(commands: readonly Command[], query: string): Command[] {
  return commands
    .filter((command) => matches(command, query))
    .map((command, index) => ({ command, index, score: rank(command.label, query) }))
    .sort((a, b) => a.score - b.score || a.index - b.index)
    .map((each) => each.command);
}

/** ⌘K: find a command by typing a few letters of it, and run it with Enter or a click. */
export function CommandPalette(props: { open: boolean; commands: () => Command[]; onClose: () => void }) {
  const [query, setQuery] = createSignal("");
  const [active, setActive] = createSignal(0);
  const shown = createMemo(() => (props.open ? ranked(props.commands(), query()).slice(0, 50) : []));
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
                <span class="cms-palette-label">
                  {command.label}
                  <Show when={command.detail}>{(detail) => <span class="cms-palette-detail">{detail()}</span>}</Show>
                </span>
                <Show when={command.shortcut}>{(keys) => <kbd>{keys()}</kbd>}</Show>
              </li>
            )}
          </For>
        </ul>
      </div>
    </Dialog>
  );
}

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
