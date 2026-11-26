/**
 * MATCH-9: how far a page is wider than the screen, and what makes it so: the outermost element whose box passes the
 * screen's edge with no parent clipping it. Runs in the page; the screen is the document's width without a scrollbar.
 */
export interface Sideways {
  /** Pixels the document is wider than the screen; 0 when it isn't. */
  over: number;
  /** The outermost element past the edge, as tag, id and first classes, with where its box runs across. */
  culprit: string | null;
}

export function readSideways(): Sideways {
  const root = document.documentElement;
  const width = root.clientWidth;
  const over = Math.max(0, root.scrollWidth - width);
  if (over === 0) return { over, culprit: null };
  // Clipped: a parent hides what passes it, and holds the element (an absolute one escapes a parent that doesn't place it).
  const clipped = (element: Element) => {
    let absolute = getComputedStyle(element).position === "absolute";
    for (let at = element.parentElement; at && at !== document.body && at !== root; at = at.parentElement) {
      const style = getComputedStyle(at);
      // An absolute element is cut from its containing block (the first positioned parent) outward.
      const placesIt = absolute && style.position !== "static";
      if (style.overflowX !== "visible" && (!absolute || placesIt)) return true;
      if (placesIt) absolute = style.position === "absolute";
    }
    return false;
  };
  // The first in document order is the outermost: a parent comes before what it holds.
  let element: Element | null = null;
  for (const each of document.body.querySelectorAll("*")) {
    const style = getComputedStyle(each);
    if (style.position === "fixed" || style.display === "none") continue;
    const rect = each.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0 || (rect.right + scrollX <= width + 0.5 && rect.left + scrollX >= -0.5)) continue;
    if (clipped(each)) continue;
    element = each;
    break;
  }
  if (!element) return { over, culprit: null };
  const rect = element.getBoundingClientRect();
  const classes = [...element.classList].slice(0, 2).map((name) => `.${name}`).join("");
  return { over, culprit: `${element.tagName.toLowerCase()}${element.id ? `#${element.id}` : ""}${classes}, ${Math.round(rect.left + scrollX)} to ${Math.round(rect.right + scrollX)}` };
}
