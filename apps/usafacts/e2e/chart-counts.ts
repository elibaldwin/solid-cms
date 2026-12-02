import type { Frame, Page } from "@playwright/test";

const BOX = ":is(.uf-flourish, .uf-embed)";

/** LOAD-7: the charts a page draws, counted by how far each got, for the preview against the page. */
export const CHART_COUNTS = {
  "charts drawn": `${BOX}[data-state="drawn"]`,
  "charts on a skeleton": `${BOX}:not([data-state="drawn"], [data-state="failed"])`,
  "charts failed": `${BOX}[data-state="failed"]`,
};

/** Brings each chart that can be seen into view and waits until it has drawn or failed, at most `wait` ms each. */
export async function settleCharts(target: Page | Frame, wait = 17_000): Promise<void> {
  await target.evaluate(
    async ({ box, wait }) => {
      for (const chart of document.querySelectorAll<HTMLElement>(box)) {
        if (!chart.checkVisibility()) continue;
        chart.scrollIntoView({ block: "center" });
        const until = Date.now() + wait;
        while (Date.now() < until && chart.dataset.state !== "drawn" && chart.dataset.state !== "failed") await new Promise((done) => setTimeout(done, 200));
      }
      scrollTo(0, 0);
    },
    { box: BOX, wait },
  );
}
