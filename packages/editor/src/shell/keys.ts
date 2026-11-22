/** A key press as the editor reads it. ⌘ is Ctrl on Windows and Linux. */
export interface KeyPress {
  key: string;
  meta: boolean;
  shift: boolean;
}

interface Binding<Action extends string> {
  action: Action;
  /** As menus, buttons and the palette show it. */
  keys: string;
  /** Another way, listed in the shortcuts overlay only. */
  also?: string;
  does: string;
  matches(press: KeyPress): boolean;
}

const press = (key: string, meta = false, shift = false) => (event: KeyPress) => event.key.toLowerCase() === key && event.meta === meta && (shift ? event.shift : !event.shift || !meta);

/**
 * Every key the editor answers (ONE-6): the session acts on the block keys, ⌘K and `?` open their dialogs, and the
 * shortcuts overlay, the palette, menus and buttons all show what is written here.
 */
export const KEYS = {
  palette: { action: "palette", keys: "⌘K", does: "Open the command palette", matches: press("k", true) },
  help: { action: "help", keys: "?", does: "Show these shortcuts", matches: (event) => event.key === "?" },
  undo: { action: "undo", keys: "⌘Z", does: "Undo", matches: press("z", true) },
  redo: { action: "redo", keys: "⇧⌘Z", also: "⌘Y", does: "Redo", matches: (event) => press("z", true, true)(event) || press("y", true)(event) },
  duplicate: { action: "duplicate", keys: "⌘D", does: "Duplicate the selected block", matches: press("d", true) },
  copy: { action: "copy", keys: "⌘C", does: "Copy the selected block", matches: press("c", true) },
  paste: { action: "paste", keys: "⌘V", does: "Paste after the selected block", matches: press("v", true) },
  remove: { action: "remove", keys: "⌫", also: "Delete", does: "Delete the selected block", matches: (event) => !event.meta && ["delete", "backspace"].includes(event.key.toLowerCase()) },
  deselect: { action: "deselect", keys: "Escape", does: "Clear the selection, or close a dialog", matches: (event) => event.key.toLowerCase() === "escape" },
} satisfies { [Action in string]: Binding<Action> };

export type KeyAction = keyof typeof KEYS;
/** What the block editor's session does with a key. */
export type BlockAction = Exclude<KeyAction, "palette" | "help">;

/** The action a key press asks for, if any. */
export function actionOf(event: KeyPress): KeyAction | undefined {
  return (Object.values(KEYS) as Binding<KeyAction>[]).find((binding) => binding.matches(event))?.action;
}

/** The keys shown beside an action. */
export const keysOf = (action: KeyAction): string => KEYS[action].keys;

/** The shortcuts overlay: every key, and what the mouse adds. */
export const SHORTCUTS: readonly { keys: string; does: string }[] = [
  ...(Object.values(KEYS) as Binding<KeyAction>[]).map((binding) => ({ keys: binding.also ? `${binding.keys} or ${binding.also}` : binding.keys, does: binding.does })),
  { keys: "Shift-click", does: "Select a range of neighboring blocks" },
];

/** Whether a key press is meant for a field being typed in. */
export const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

/**
 * The window's key handler for an editor screen: ⌘K from anywhere, a field being typed in included; `?` and the
 * screen's own keys only when nothing is being typed in, and no menu or dialog is open to handle them itself.
 */
export function editorKeys(on: { palette(): void; help(): void; other?(event: KeyPress): boolean }): (event: KeyboardEvent) => void {
  return (event) => {
    const key = { key: event.key, meta: event.metaKey || event.ctrlKey, shift: event.shiftKey };
    if (KEYS.palette.matches(key)) {
      if (document.querySelector("dialog[open]")) return;
      event.preventDefault();
      on.palette();
      return;
    }
    // Escape deselects from a field too. Other keys stay out of the way while one is being typed in.
    if (isTyping(event.target) && event.key !== "Escape") return;
    if (document.querySelector('[popover="auto"]:popover-open, dialog[open]')) return;
    if (KEYS.help.matches(key)) {
      event.preventDefault();
      on.help();
      return;
    }
    if (on.other?.(key)) event.preventDefault();
  };
}
