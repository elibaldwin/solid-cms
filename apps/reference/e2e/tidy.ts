import type { Page } from "@playwright/test";
import { expect } from "@cms/e2e";

/**
 * Faults of the editor's layout that can be found on any screen (ED-1, ED-3, ED-4, ED-5):
 * - a control drawn in the browser's own bevelled look;
 * - a checkbox or switch off its label's first line, or a field's description not under its label;
 * - a table row taller than the others, because a value wrapped;
 * - something in the top bar, or the canvas's size bar, off the bar's center line.
 */
export function tidyProblems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const problems: string[] = [];
    const shown = (element: Element) => element.getClientRects().length > 0 && getComputedStyle(element).visibility !== "hidden";
    const named = (element: Element) => (element.getAttribute("aria-label") ?? element.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
    const middle = (element: Element) => {
      const box = element.getBoundingClientRect();
      return box.top + box.height / 2;
    };

    for (const control of document.querySelectorAll("button, select, textarea, input:not([type=checkbox], [type=radio], [type=range], [type=color], [type=file], [type=hidden])")) {
      if (shown(control) && ["outset", "inset"].includes(getComputedStyle(control).borderTopStyle)) problems.push(`ED-5: ${control.localName} "${named(control)}" has the browser's own bevel`);
    }

    for (const field of document.querySelectorAll('.cms-field:is([data-layout="inline"], [data-layout="check"])')) {
      const label = field.querySelector(":scope > .cms-field-label");
      if (!label || !shown(field)) continue;
      const left = label.getBoundingClientRect().left;
      for (const note of field.querySelectorAll(":scope > :is(.cms-field-help, .cms-field-error)")) {
        if (Math.abs(note.getBoundingClientRect().left - left) > 1) problems.push(`ED-4: what "${named(label)}" says about itself doesn't start at its label`);
      }
      const control = field.querySelector(":scope > .cms-field-control :is(.cms-checkbox-box, .cms-toggle)");
      if (!control) continue;
      const style = getComputedStyle(label);
      const firstLine = label.getBoundingClientRect().top + parseFloat(style.paddingTop) + parseFloat(style.lineHeight) / 2;
      if (control.getBoundingClientRect().right > left || Math.abs(middle(control) - firstLine) > 1) problems.push(`ED-4: the control of "${named(label)}" isn't before its label's first line`);
    }

    for (const table of document.querySelectorAll(".cms-table")) {
      const rows = [...table.querySelectorAll("tbody tr")].filter((row) => shown(row) && !row.querySelector("[colspan]"));
      const heights = rows.map((row) => row.getBoundingClientRect().height);
      if (heights.length > 1 && Math.max(...heights) - Math.min(...heights) > 1) {
        const tallest = rows[heights.indexOf(Math.max(...heights))]!;
        problems.push(`ED-1: a value wraps in the table row "${named(tallest)}"`);
      }
    }

    for (const bar of document.querySelectorAll(".cms-topbar, .cms-canvas-bar")) {
      if (!shown(bar)) continue;
      const parts = [...bar.querySelectorAll(":is(.cms-topbar-start, .cms-topbar-center, .cms-topbar-end, .cms-crumbs, .cms-crumb-home, .cms-brand, .cms-canvas-bar, .cms-size) > *")].filter(
        (part) => shown(part) && part.getBoundingClientRect().height > 1 && !part.matches(".cms-sr-only, dialog, [popover]"),
      );
      const centers = parts.map(middle).sort((a, b) => a - b);
      const line = centers[Math.floor(centers.length / 2)] ?? 0;
      for (const part of parts) if (Math.abs(middle(part) - line) > 1) problems.push(`ED-3: "${named(part) || part.className}" is off its bar's center line by ${(middle(part) - line).toFixed(1)}px`);
    }
    return problems;
  });
}

/** Soft, like the accessibility check beside it, so one run reports every screen with a fault. */
export async function expectTidy(page: Page, what: string): Promise<void> {
  expect.soft(await tidyProblems(page), `${what} has layout faults`).toEqual([]);
}
