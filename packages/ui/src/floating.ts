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

/**
 * Keeps a top-layer element placed against its anchor for as long as it is open.
 * Returns the function that stops following.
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
  };
  if (anchor instanceof Element) return autoUpdate(anchor, floating, () => void place());
  void place();
  return () => {};
}

/** The elements inside a container that Tab can reach. */
export const focusable = (container: HTMLElement): HTMLElement[] =>
  [...container.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"]), [contenteditable="true"]')].filter(
    (element) => !element.hasAttribute("disabled") && element.getClientRects().length > 0,
  );
