import type { JSX } from "@solidjs/web";
import { Show, createEffect, createSignal, createUniqueId, onCleanup } from "solid-js";
import { focusable, follow, type Placement } from "./floating";

/** Spread these onto the button that opens the popover or menu. */
export interface TriggerProps {
  ref: (element: HTMLElement) => void;
  popovertarget: string;
  "aria-haspopup": "dialog" | "menu";
  "aria-expanded": "true" | "false";
}

/**
 * A floating panel anchored to the button that opens it. It uses the platform's popover: the top layer,
 * dismissal by Escape or a click outside, and focus returned to the trigger come from the browser.
 * The content is created when it opens and disposed when it closes.
 */
export function Popover(props: {
  trigger: (props: TriggerProps) => JSX.Element;
  /** Names the panel for assistive tech. */
  label: string;
  placement?: Placement;
  /** Set to control it from outside. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  class?: string;
  children: JSX.Element | ((close: () => void) => JSX.Element);
}) {
  const id = createUniqueId();
  const [open, setOpen] = createSignal(false);
  let anchor: HTMLElement | undefined;
  let panel: HTMLDivElement | undefined;
  let stop: (() => void) | undefined;
  const close = () => panel?.matches(":popover-open") && panel.hidePopover();

  const onToggle = (event: Event) => {
    const now = (event as ToggleEvent).newState === "open";
    setOpen(now);
    props.onOpenChange?.(now);
    stop?.();
    stop = now && anchor && panel ? follow(anchor, panel, { placement: props.placement ?? "bottom-start" }) : undefined;
    // The content exists only after the next flush.
    if (now) queueMicrotask(() => panel && (focusable(panel)[0] ?? panel).focus());
  };
  createEffect(
    () => props.open,
    (wanted) => {
      if (wanted === undefined || !panel || wanted === panel.matches(":popover-open")) return;
      if (wanted) panel.showPopover();
      else panel.hidePopover();
    },
  );
  onCleanup(() => stop?.());

  const content = () => (typeof props.children === "function" ? (props.children as (close: () => void) => JSX.Element)(close) : props.children);
  return (
    <>
      {props.trigger({
        ref: (element) => (anchor = element),
        popovertarget: id,
        "aria-haspopup": "dialog",
        get "aria-expanded"() {
          return open() ? ("true" as const) : ("false" as const);
        },
      })}
      <div
        ref={(element) => {
          panel = element;
          element.addEventListener("toggle", onToggle);
        }}
        id={id}
        popover="auto"
        role="dialog"
        aria-label={props.label}
        tabindex={-1}
        class={["cms-popover", "cms-ui", props.class]}
      >
        <Show when={open()}>{content()}</Show>
      </div>
    </>
  );
}
