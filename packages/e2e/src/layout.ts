// SITE-1 and SITE-2, found mechanically on any page. Each runs in the browser, so it must not close over anything.

/**
 * SITE-2: grids and wrapping rows of items whose rows touch. Rows are what wrapping made: items side by side, then more
 * below. An item's bottom is where anything in it is drawn, so a card that spills out of its cell counts.
 */
export function touchingRows(root: Element): string[] {
  const name = (element: Element) => {
    const parts: string[] = [];
    for (let at: Element | null = element; at && at !== document.body && parts.length < 3; at = at.parentElement) parts.unshift(at.localName + [...at.classList].slice(0, 1).map((each) => `.${each}`).join(""));
    return parts.join(" > ");
  };
  const drawnBottom = (element: Element): number => {
    let bottom = element.getBoundingClientRect().bottom;
    if (getComputedStyle(element).overflow !== "visible") return bottom;
    for (const child of element.children) if (child.checkVisibility()) bottom = Math.max(bottom, drawnBottom(child));
    return bottom;
  };
  const found: string[] = [];
  for (const container of [root, ...root.querySelectorAll("*")]) {
    const style = getComputedStyle(container);
    const wraps = style.display.endsWith("grid") || (style.display.endsWith("flex") && style.flexWrap === "wrap" && style.flexDirection.startsWith("row"));
    if (!wraps) continue;
    const items = [...container.children].filter((child) => {
      const box = child.getBoundingClientRect();
      return child.checkVisibility() && box.width > 0 && box.height > 0 && !["absolute", "fixed"].includes(getComputedStyle(child).position);
    });
    const rows: Element[][] = [];
    let bottom = -Infinity;
    for (const item of items.toSorted((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)) {
      const box = item.getBoundingClientRect();
      if (box.top >= bottom - 0.5) rows.push([]);
      rows.at(-1)!.push(item);
      bottom = Math.max(rows.at(-1)!.length === 1 ? -Infinity : bottom, box.bottom);
    }
    if (rows.length < 2 || !rows.some((row) => row.length > 1)) continue;
    for (let at = 1; at < rows.length; at++) {
      const gap = Math.min(...rows[at]!.map((item) => item.getBoundingClientRect().top)) - Math.max(...rows[at - 1]!.map(drawnBottom));
      if (gap < 1) found.push(`${name(container)}: rows ${at} and ${at + 1} are ${Math.round(gap)}px apart`);
    }
  }
  return found;
}

/** SITE-2: a button, or a link drawn as one, closer than 8px under what is stacked above it. */
export function crampedControls(root: Element): string[] {
  const found: string[] = [];
  for (const control of root.querySelectorAll('a, button, summary, input[type="submit"], input[type="button"]')) {
    if (!control.checkVisibility()) continue;
    const style = getComputedStyle(control);
    const drawn = style.backgroundColor !== "rgba(0, 0, 0, 0)" || Number.parseFloat(style.borderTopWidth) > 0;
    if (!control.classList.contains("cms-button") && !(drawn && style.display !== "inline")) continue;
    let above = control.previousElementSibling;
    while (above && !(above.checkVisibility() && above.getBoundingClientRect().height > 0)) above = above.previousElementSibling;
    if (!above) continue;
    const box = control.getBoundingClientRect();
    const other = above.getBoundingClientRect();
    const stacked = other.bottom <= box.top + 1 && other.left < box.right && box.left < other.right;
    if (stacked && box.top - other.bottom < 8) found.push(`"${(control.textContent ?? "").trim().slice(0, 40)}" is ${Math.round(box.top - other.bottom)}px under the ${above.localName} above it`);
  }
  return found;
}

/**
 * SITE-1: the lists under a root (itself included) whose items mix having an image with not having one, and where their
 * text doesn't start in one place: on different lines within a row of items, or in different columns within a column
 * of them. An item's text starts where its first words are drawn.
 */
export function misalignedLists(root: Element): { mixed: number; found: string[] } {
  const lists = [root, ...root.querySelectorAll("ul, ol")].filter((list) => {
    if (!list.matches("ul, ol")) return false;
    const items = [...list.children].filter((item) => item.checkVisibility());
    const pictured = items.filter((item) => item.querySelector("img, picture"));
    return pictured.length > 0 && pictured.length < items.length;
  });
  const found: string[] = [];
  for (const list of lists) {
    const starts = [...list.children]
      .filter((item) => item.checkVisibility())
      .map((item) => {
        const walker = document.createTreeWalker(item, NodeFilter.SHOW_TEXT, { acceptNode: (node) => (node.nodeValue?.trim() && !node.parentElement?.closest('[aria-hidden="true"]') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP) });
        const text = walker.nextNode();
        const range = document.createRange();
        if (text) range.selectNodeContents(text);
        return { item: item.getBoundingClientRect(), text: text ? range.getClientRects()[0] : undefined, words: (text?.nodeValue ?? "").trim().slice(0, 30) };
      })
      .filter((each) => each.text);
    for (const [at, each] of starts.entries()) {
      for (const other of starts.slice(0, at)) {
        if (Math.abs(other.item.top - each.item.top) < 1 && Math.abs(other.text!.top - each.text!.top) > 1) found.push(`"${each.words}" starts ${Math.round(each.text!.top - other.text!.top)}px lower than "${other.words}" in its row`);
        if (Math.abs(other.item.left - each.item.left) < 1 && Math.abs(other.text!.left - each.text!.left) > 1) found.push(`"${each.words}" starts ${Math.round(each.text!.left - other.text!.left)}px further right than "${other.words}" in its column`);
      }
    }
  }
  return { mixed: lists.length, found };
}
