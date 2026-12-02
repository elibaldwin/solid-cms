import type { Locator, Page } from "@playwright/test";
import { expect, test } from "@cms/e2e";

// BAR-1, BAR-2: the editor's top bar and the canvas's bar, with the longest title and unpublished changes, at the widths
// the editor is used at: no control over another, each inside its bar and on screen, the cut title whole in a tooltip.
const TITLE = "What percentage of public school funding in a state the size of Rhode Island comes from the federal government each year";

/** Each visible control of a bar that overlaps another, or isn't wholly inside the bar and the window. */
function faults(bar: Locator) {
  return bar.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const parts = [...element.querySelectorAll<HTMLElement>("button, a, select, input, h1, .cms-badge, .cms-save-state")]
      .filter((part) => part.getClientRects().length > 0 && !part.parentElement?.closest("button, a"))
      .map((part) => ({ name: (part.getAttribute("aria-label") ?? part.textContent ?? "").trim().slice(0, 40), rect: part.getBoundingClientRect() }));
    const found: string[] = [];
    for (const { name, rect } of parts) {
      if (rect.left < box.left - 0.5 || rect.right > box.right + 0.5 || rect.top < box.top - 0.5 || rect.bottom > box.bottom + 0.5) found.push(`${name}: outside its bar`);
      if (rect.left < 0 || rect.right > innerWidth) found.push(`${name}: off screen`);
    }
    for (const [index, one] of parts.entries())
      for (const other of parts.slice(index + 1)) {
        const across = Math.min(one.rect.right, other.rect.right) - Math.max(one.rect.left, other.rect.left);
        const down = Math.min(one.rect.bottom, other.rect.bottom) - Math.max(one.rect.top, other.rect.top);
        if (across > 0.5 && down > 0.5) found.push(`${one.name} over ${other.name}`);
      }
    return found;
  });
}

async function checkBars(page: Page, scope: Locator) {
  for (const width of [1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const top = scope.locator(".cms-topbar").first();
    await expect(top.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await faults(top), `top bar at ${width}`).toEqual([]);
    expect(await faults(scope.locator(".cms-canvas-bar").first()), `canvas bar at ${width}`).toEqual([]);
  }
}

test("BAR-1 and BAR-2: the page editor's bars, with a long title and unpublished changes, hold every control in sight at 1024, 1280 and 1440", async ({ page }) => {
  await page.goto("/admin");
  await page.getByRole("button", { name: "New page" }).click();
  const dialog = page.getByRole("dialog", { name: "New page" });
  await dialog.getByLabel("Title", { exact: true }).fill(TITLE);
  await dialog.getByLabel("Address", { exact: true }).fill(`/long-title-${Date.now().toString(36)}`);
  await dialog.getByRole("button", { name: "Create page" }).click();
  await expect(page).toHaveURL(/\/admin\/pages\/[\w-]{8,}(\?|$)/);
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.locator(".cms-topbar .cms-publication")).toHaveText("Published");
  await page.getByRole("tab", { name: "Page" }).click();
  await page.getByLabel("Title", { exact: true }).fill(`${TITLE}, again`);
  await expect(page.locator(".cms-topbar .cms-publication")).toContainText("unpublished changes");
  await expect(page.getByRole("button", { name: "Review changes" })).toBeVisible();
  await checkBars(page, page.locator(".cms-editor").first());

  // The title gives way before anything else, and is whole on hover.
  await page.setViewportSize({ width: 1280, height: 800 });
  const heading = page.locator(".cms-topbar").getByRole("heading", { level: 1 });
  expect(await heading.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);
  await heading.hover();
  await expect(page.getByRole("tooltip")).toHaveText(`${TITLE}, again`);
  // The preview's own controls are the canvas bar's.
  const canvasBar = page.locator(".cms-canvas-bar");
  await expect(canvasBar.getByRole("radiogroup", { name: "Device" })).toBeVisible();
  await expect(canvasBar.getByRole("radiogroup", { name: "Preview color scheme" })).toBeVisible();
  await expect(page.locator(".cms-topbar").getByRole("radiogroup")).toHaveCount(0);
});

test("BAR-1: a fragment's editor holds every control in sight at 1024, 1280 and 1440", async ({ page }) => {
  await page.goto("/admin/fragments/frag-lab-card");
  await checkBars(page, page.locator(".cms-editor").first());
});
