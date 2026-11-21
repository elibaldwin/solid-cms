import type { Page } from "@playwright/test";
import { expect } from "@cms/e2e";

/**
 * A fault of the editor's layout that can be found on any screen (ED-1): a table row taller than the others, because a
 * value wrapped. Alignment itself is visual polish, judged in the gallery and by QA (GATE-5).
 */
export function tidyProblems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const problems: string[] = [];
    const shown = (element: Element) => element.getClientRects().length > 0 && getComputedStyle(element).visibility !== "hidden";
    const named = (element: Element) => (element.getAttribute("aria-label") ?? element.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
    for (const table of document.querySelectorAll(".cms-table")) {
      const rows = [...table.querySelectorAll("tbody tr")].filter((row) => shown(row) && !row.querySelector("[colspan]"));
      const heights = rows.map((row) => row.getBoundingClientRect().height);
      if (heights.length > 1 && Math.max(...heights) - Math.min(...heights) > 1) {
        const tallest = rows[heights.indexOf(Math.max(...heights))]!;
        problems.push(`ED-1: a value wraps in the table row "${named(tallest)}"`);
      }
    }

    return problems;
  });
}

/** Soft, like the accessibility check beside it, so one run reports every screen with a fault. */
export async function expectTidy(page: Page, what: string): Promise<void> {
  expect.soft(await tidyProblems(page), `${what} has layout faults`).toEqual([]);
}
