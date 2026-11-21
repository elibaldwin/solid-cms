export interface PickHandlers {
  onHover(element: Element | null): void;
  onPick(element: Element): void;
  onCancel(): void;
  /** Events on the overlay itself, which go through untouched. */
  ignore?(event: Event): boolean;
}

const BLOCKED = ["pointerdown", "pointerup", "mousedown", "mouseup", "click", "dblclick", "auxclick", "contextmenu", "touchstart", "touchend"];

/** Picks an element with the pointer, without the page seeing the click. Returns a function that stops picking. */
export function startPicking(handlers: PickHandlers): () => void {
  const block = (event: Event) => {
    if (handlers.ignore?.(event)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.type === "click" && event.target instanceof Element) handlers.onPick(event.target);
  };
  const move = (event: PointerEvent) => handlers.onHover(handlers.ignore?.(event) || !(event.target instanceof Element) ? null : event.target);
  const key = (event: KeyboardEvent) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopImmediatePropagation();
    handlers.onCancel();
  };
  for (const type of BLOCKED) addEventListener(type, block, { capture: true, passive: false });
  addEventListener("pointermove", move, true);
  addEventListener("keydown", key, true);
  return () => {
    for (const type of BLOCKED) removeEventListener(type, block, { capture: true });
    removeEventListener("pointermove", move, true);
    removeEventListener("keydown", key, true);
  };
}
