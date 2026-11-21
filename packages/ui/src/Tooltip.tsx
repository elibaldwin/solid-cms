import { onCleanup } from "solid-js";
import { follow, tokenPx, type Placement } from "./floating";

// One tooltip element serves the whole document. It lives in the top layer, so nothing can cover it.
let tip: HTMLDivElement | undefined;
let owner: HTMLElement | undefined;
let stop: (() => void) | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;

function hide(): void {
  clearTimeout(timer);
  stop?.();
  stop = undefined;
  owner = undefined;
  if (tip?.matches(":popover-open")) tip.hidePopover();
}

function show(element: HTMLElement, text: string, shortcut: string | undefined, placement: Placement): void {
  if (!element.isConnected) return;
  if (!tip) {
    tip = document.createElement("div");
    tip.className = "cms-tooltip";
    tip.setAttribute("popover", "manual");
    tip.setAttribute("role", "tooltip");
    document.body.append(tip);
    // Any press, key or scroll means the pointer's target is no longer what the tooltip describes.
    for (const type of ["pointerdown", "keydown", "wheel"]) window.addEventListener(type, hide, { capture: true, passive: true });
  }
  hide();
  tip.replaceChildren(text);
  if (shortcut) {
    const keys = document.createElement("kbd");
    keys.className = "cms-kbd";
    keys.textContent = shortcut;
    tip.append(keys);
  }
  try {
    tip.showPopover();
  } catch {
    // The browser refuses while it is in the middle of showing or hiding another popover. No tooltip this time.
    return;
  }
  owner = element;
  stop = follow(element, tip, { placement, gap: tokenPx("--cms-space-1-5", 6) });
}

/**
 * A directive for text cut short with `cms-truncate`: `<a class="cms-truncate" ref={fullText()}>…</a>`. While the text
 * doesn't fit, hovering or focusing it shows the whole of it. The element's own text stays its accessible name.
 */
export function fullText() {
  let target: HTMLElement | undefined;
  const attach = tooltip(() => (target && target.scrollWidth > target.clientWidth ? target.textContent?.trim() || undefined : undefined));
  return (element: HTMLElement) => {
    target = element;
    attach(element);
  };
}

/**
 * A directive: `<button ref={tooltip(() => "Save")} />`. The tooltip appears after a short hover, or at once on
 * keyboard focus. It is a visual hint only; the element still needs its own accessible name.
 */
export function tooltip(content: () => string | undefined, options: { shortcut?: () => string | undefined; placement?: Placement } = {}) {
  let target: HTMLElement | undefined;
  onCleanup(() => {
    if (target && owner === target) hide();
  });
  return (element: HTMLElement) => {
    target = element;
    const open = () => {
      const text = content();
      if (text) show(element, text, options.shortcut?.(), options.placement ?? "bottom");
    };
    element.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "touch") return;
      clearTimeout(timer);
      timer = setTimeout(open, tokenPx("--cms-tooltip-delay", 450));
    });
    element.addEventListener("pointerleave", () => {
      if (owner === element || timer) hide();
    });
    element.addEventListener("focus", () => {
      // Focus often arrives while a menu or popover is closing and handing focus back; wait until that is over.
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (document.activeElement === element && element.matches(":focus-visible")) open();
      }, 0);
    });
    element.addEventListener("blur", () => {
      if (owner === element) hide();
    });
  };
}
