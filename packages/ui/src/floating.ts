import { autoUpdate, computePosition, flip, offset, shift, size, type Placement, type VirtualElement } from "@floating-ui/dom";

export type { Placement };
export type Anchor = Element | { x: number; y: number };

/** Reads a length token (a custom property in px) from the document, for the few places script needs one. */
export function tokenPx(name: string, fallback: number): number {
  const value = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name));
  return Number.isFinite(value) ? value : fallback;
}

const virtual = (point: { x: number; y: number }): VirtualElement => ({
  getBoundingClientRect: () => ({ x: point.x, y: point.y, left: point.x, top: point.y, right: point.x, bottom: point.y, width: 0, height: 0 }),
});

/** Marks a panel that scrolls with where there is more to see, "above", "below" or both (SMALL-9). */
function markMore(panel: HTMLElement) {
  const more = [panel.scrollTop > 1 ? "above" : "", panel.scrollTop + panel.clientHeight < panel.scrollHeight - 1 ? "below" : ""].filter(Boolean).join(" ");
  if (more) panel.dataset.more = more;
  else delete panel.dataset.more;
}

/**
 * Keeps a top-layer element placed against its anchor for as long as it is open, and marks where it has more to scroll
 * to. Returns the function that stops following.
 */
export function follow(anchor: Anchor, floating: HTMLElement, options: { placement?: Placement; gap?: number; matchWidth?: boolean } = {}): () => void {
  const reference = anchor instanceof Element ? anchor : virtual(anchor);
  const edge = tokenPx("--cms-space-2", 8);
  const place = async () => {
    const { x, y } = await computePosition(reference, floating, {
      strategy: "fixed",
      placement: options.placement ?? "bottom-start",
      middleware: [
        offset(options.gap ?? tokenPx("--cms-space-1", 4)),
        flip({ padding: edge }),
        shift({ padding: edge }),
        size({
          padding: edge,
          apply({ availableHeight, rects, elements }) {
            elements.floating.style.maxHeight = `${Math.max(availableHeight, 120)}px`;
            if (options.matchWidth) elements.floating.style.minWidth = `${rects.reference.width}px`;
          },
        }),
      ],
    });
    floating.style.left = `${x}px`;
    floating.style.top = `${y}px`;
    markMore(floating);
  };
  const onScroll = () => markMore(floating);
  floating.addEventListener("scroll", onScroll, { passive: true });
  const content = typeof MutationObserver === "undefined" ? undefined : new MutationObserver(onScroll);
  content?.observe(floating, { childList: true, subtree: true });
  const stop = anchor instanceof Element ? autoUpdate(anchor, floating, () => void place()) : (void place(), () => {});
  return () => {
    stop();
    content?.disconnect();
    floating.removeEventListener("scroll", onScroll);
    delete floating.dataset.more;
  };
}

/** The elements inside a container that Tab can reach. */
export const focusable = (container: HTMLElement): HTMLElement[] =>
  [...container.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"]), [contenteditable="true"]')].filter(
    (element) => !element.hasAttribute("disabled") && element.getClientRects().length > 0,
  );
