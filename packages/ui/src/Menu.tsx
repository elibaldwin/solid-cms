import type { JSX } from "@solidjs/web";
import { For, Show, createEffect, createSignal, createUniqueId, onCleanup } from "solid-js";
import { Check } from "lucide";
import { follow, type Anchor, type Placement } from "./floating";
import { Icon, type IconNode } from "./Icon";
import type { TriggerProps } from "./Popover";

export type MenuItem =
  | {
      label: string;
      onSelect: () => void;
      icon?: IconNode;
      /** Shown at the end of the row, e.g. "⌘D". Display only. */
      shortcut?: string;
      danger?: boolean;
      disabled?: boolean;
      /** Draws a check mark: the item is a toggle or the current choice. */
      checked?: boolean;
    }
  | { separator: true }
  | { heading: string };

const isAction = (item: MenuItem): item is Extract<MenuItem, { label: string }> => "label" in item;

interface MenuHandle {
  /** Says where the menu should appear the next time it opens. */
  prepare(anchor: Anchor, placement?: Placement): void;
  openAt(anchor: Anchor, placement?: Placement): void;
  close(): void;
}

/** The menu itself: a popover of items with arrow-key movement, Home/End and first-letter jumps. */
function MenuPanel(props: {
  id: string;
  label: string;
  items: readonly MenuItem[];
  handle: (handle: MenuHandle) => void;
  onToggle?: (open: boolean) => void;
  class?: string | undefined;
}) {
  let panel: HTMLDivElement | undefined;
  let stop: (() => void) | undefined;
  let pending: { anchor: Anchor; placement: Placement } | undefined;
  const entries = () => [...(panel?.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]:not(:disabled)') ?? [])];
  const close = () => panel?.matches(":popover-open") && panel.hidePopover();

  const onToggle = (event: Event) => {
    const open = (event as ToggleEvent).newState === "open";
    stop?.();
    stop = open && pending && panel ? follow(pending.anchor, panel, { placement: pending.placement }) : undefined;
    // With every item disabled the menu itself takes focus, so Escape and Tab still reach it.
    if (open) queueMicrotask(() => (entries()[0] ?? panel)?.focus());
    props.onToggle?.(open);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const all = entries();
    const at = all.indexOf(document.activeElement as HTMLButtonElement);
    let next: HTMLButtonElement | undefined;
    if (event.key === "ArrowDown") next = all[(at + 1) % all.length];
    else if (event.key === "ArrowUp") next = all[(at - 1 + all.length) % all.length];
    else if (event.key === "Home") next = all[0];
    else if (event.key === "End") next = all.at(-1);
    else if (event.key === "Tab") return void close();
    else if (event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey) {
      const letter = event.key.toLowerCase();
      const matches = all.filter((entry) => entry.textContent?.trim().toLowerCase().startsWith(letter));
      next = matches[(matches.indexOf(all[at]!) + 1) % Math.max(matches.length, 1)];
      if (!next) return;
    } else return;
    event.preventDefault();
    next?.focus();
  };
  onCleanup(() => stop?.());

  return (
    <div
      ref={(element) => {
        panel = element;
        element.addEventListener("toggle", onToggle);
        props.handle({
          prepare(anchor, placement = "bottom-start") {
            pending = { anchor, placement };
          },
          openAt(anchor, placement = "bottom-start") {
            pending = { anchor, placement };
            if (element.matches(":popover-open")) element.hidePopover();
            element.showPopover();
          },
          close,
        });
      }}
      id={props.id}
      popover="auto"
      role="menu"
      aria-label={props.label}
      tabindex={-1}
      class={["cms-menu", "cms-ui", props.class]}
      onKeyDown={onKeyDown}
    >
      <For each={props.items}>
        {(item) => (
          <Show
            when={isAction(item) ? item : undefined}
            fallback={
              "heading" in item ? (
                <div class="cms-menu-heading cms-caps" role="presentation">
                  {item.heading}
                </div>
              ) : (
                <div class="cms-menu-separator" role="separator" />
              )
            }
          >
            {(action) => (
              <button
                type="button"
                role={action().checked === undefined ? "menuitem" : "menuitemcheckbox"}
                aria-checked={action().checked === undefined ? undefined : action().checked ? "true" : "false"}
                class="cms-menu-item"
                data-danger={action().danger ? "" : undefined}
                tabindex={-1}
                disabled={action().disabled}
                onClick={() => {
                  close();
                  action().onSelect();
                }}
                onPointerMove={(event) => event.currentTarget.focus({ preventScroll: true })}
              >
                <span class="cms-menu-icon" aria-hidden="true">
                  <Show when={action().checked ? Check : action().icon}>{(icon) => <Icon icon={icon()} />}</Show>
                </span>
                <span class="cms-menu-label">{action().label}</span>
                <Show when={action().shortcut}>
                  <kbd class="cms-kbd" aria-hidden="true">
                    {action().shortcut}
                  </kbd>
                </Show>
              </button>
            )}
          </Show>
        )}
      </For>
    </div>
  );
}

/** A menu opened by a button. */
export function Menu(props: {
  trigger: (props: TriggerProps) => JSX.Element;
  items: readonly MenuItem[];
  label: string;
  placement?: Placement;
  class?: string;
}) {
  const id = createUniqueId();
  const [open, setOpen] = createSignal(false);
  let anchor: HTMLElement | undefined;
  let handle: MenuHandle | undefined;
  return (
    <>
      {props.trigger({
        ref: (element) => {
          anchor = element;
          // The browser toggles the popover for its popovertarget; this only says where the menu should appear.
          element.addEventListener("click", () => handle?.prepare(element, props.placement));
          element.addEventListener("keydown", (event) => {
            if (event.key !== "ArrowDown" || open() || !anchor) return;
            event.preventDefault();
            handle?.openAt(anchor, props.placement);
          });
        },
        popovertarget: id,
        "aria-haspopup": "menu",
        get "aria-expanded"() {
          return open() ? ("true" as const) : ("false" as const);
        },
      })}
      <MenuPanel id={id} label={props.label} items={props.items} handle={(made) => (handle = made)} onToggle={setOpen} class={props.class} />
    </>
  );
}

/** A menu for whatever is right-clicked inside it. The keyboard's context-menu key opens it for the focused element. */
export function ContextMenu(props: {
  /** The items for this click. Return none to leave the browser's own menu alone. */
  items: (event: MouseEvent) => readonly MenuItem[];
  label: string;
  class?: string;
  children: JSX.Element;
}) {
  const id = createUniqueId();
  const [items, setItems] = createSignal<readonly MenuItem[]>([]);
  let handle: MenuHandle | undefined;
  const onContextMenu = (event: MouseEvent) => {
    const next = props.items(event);
    if (next.length === 0) return;
    event.preventDefault();
    setItems(next);
    // A keyboard-triggered event has no pointer position; anchor to the element instead.
    const target = event.target as Element;
    const anchor: Anchor = event.clientX === 0 && event.clientY === 0 ? target : { x: event.clientX, y: event.clientY };
    queueMicrotask(() => handle?.openAt(anchor));
  };
  return (
    <div class={["cms-context", props.class]} onContextMenu={onContextMenu}>
      {props.children}
      <MenuPanel id={id} label={props.label} items={items()} handle={(made) => (handle = made)} />
    </div>
  );
}

/** A menu shown at a point, for callers that learn of the click some other way (the preview canvas). */
export function MenuAt(props: { at: { x: number; y: number } | null; items: readonly MenuItem[]; label: string; onClose: () => void }) {
  const id = createUniqueId();
  let handle: MenuHandle | undefined;
  createEffect(
    () => props.at,
    (at) => {
      if (at) queueMicrotask(() => handle?.openAt(at));
      else handle?.close();
    },
  );
  return <MenuPanel id={id} label={props.label} items={props.items} handle={(made) => (handle = made)} onToggle={(open) => !open && props.at && props.onClose()} />;
}
