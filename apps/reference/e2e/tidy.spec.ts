import type { Page } from "@playwright/test";
import { expect, openEditor, test } from "@cms/e2e";

// The editor's own UI, tidied after QA round 1 (M33). The checks any screen can take are in tidy.ts and run on every
// screen ui.spec.ts visits; these state each comment's case.

const middle = async (page: Page, selector: string) => {
  const box = (await page.locator(selector).first().boundingBox())!;
  return box.y + box.height / 2;
};

test("ED-1: a long title and address stay on one line in the pages list, whole in a tooltip and the accessible name, and the columns hold still", async ({ page }) => {
  const title = "A page whose title runs on far longer than its column in the pages list has any room for";
  await page.goto("/admin");
  await page.getByRole("button", { name: "New page" }).click();
  const dialog = page.getByRole("dialog", { name: "New page" });
  await dialog.getByLabel("Title", { exact: true }).fill(title);
  const path = await dialog.getByLabel("Address", { exact: true }).inputValue();
  await dialog.getByRole("button", { name: "Create page" }).click();
  await expect(page).toHaveURL(/\/admin\/pages\//);

  await page.goto("/admin");
  const link = page.getByRole("link", { name: title, exact: true });
  await expect(link).toBeVisible();
  const columns = () => page.locator(".cms-table thead th").evaluateAll((cells) => cells.map((cell) => Math.round(cell.getBoundingClientRect().left)));
  const everyPage = await columns();
  // One line, cut short: the row is as tall as any other.
  const row = page.getByRole("row").filter({ has: link });
  const rowHeight = (await row.boundingBox())!.height;
  expect(Math.abs(rowHeight - (await page.getByRole("row", { name: /About/ }).first().boundingBox())!.height)).toBeLessThanOrEqual(1);
  expect(await link.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);
  const address = row.locator("td").nth(1).locator(".cms-truncate");
  await expect(address).toHaveText(path);
  expect(await address.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);

  // The whole text is a hover away, or a focus away for the title's link.
  await link.hover();
  await expect(page.getByRole("tooltip")).toHaveText(title);
  await address.hover();
  await expect(page.getByRole("tooltip")).toHaveText(path);

  // Filtered down to that one row, the columns are where they were.
  await page.getByRole("searchbox", { name: "Search pages" }).fill("runs on far longer");
  await expect(page.locator(".cms-table tbody tr")).toHaveCount(1);
  expect(await columns()).toEqual(everyPage);
});

test("ED-2: a reference to an entry with no image shows its type's icon, or nothing, but never an empty box", async ({ page }) => {
  await page.goto("/admin/content/product/prod-cap");
  const related = page.getByRole("group", { name: "Related" });
  await expect(related.locator(".cms-ref-item")).toHaveCount(2);
  await expect(related.locator(".cms-ref-label")).toHaveText(["Tote", "Mug"]);
  // Product declares an icon; category doesn't.
  await expect(related.locator(".cms-ref-item svg.cms-ref-icon")).toHaveCount(2);
  const category = page.getByRole("group", { name: "Category" });
  await expect(category.locator(".cms-ref-label")).toHaveText("Travel");
  await expect(category.locator(".cms-ref-icon")).toHaveCount(0);
  await expect(page.locator(".cms-ref-thumb")).toHaveCount(0);
  // The type's icon marks it in the navigation too.
  await expect(page.getByRole("navigation", { name: "Content" }).getByRole("link", { name: "Product" }).locator("svg")).toHaveCount(1);
});

for (const width of [1280, 1680]) {
  test(`ED-3: the page and fragment editor's top bar keeps everything on one center line, ${width}px wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const open of [() => openEditor(page, "page-about"), () => page.goto("/admin/fragments/frag-badge")]) {
      await open();
      await expect(page.locator(".cms-publication")).toBeVisible();
      const parts = [".cms-topbar-start > .cms-icon-button", ".cms-brand-logo", ".cms-brand-name", ".cms-crumb-sep", ".cms-crumb-current", ".cms-publication", ".cms-save-state", ".cms-topbar-center .cms-segmented", ".cms-viewport-size", '.cms-topbar-end .cms-button[data-variant="primary"]'];
      const centers = await Promise.all(parts.map((selector) => middle(page, selector)));
      expect(Math.max(...centers) - Math.min(...centers), parts.map((selector, index) => `${selector}: ${centers[index]}`).join("\n")).toBeLessThanOrEqual(1);
    }
  });
}

test("ED-4: a checkbox with a description sits on its label's first line, and the description starts under the label", async ({ page }) => {
  await openEditor(page, "page-about");
  await page.getByRole("tab", { name: "Page", exact: true }).click();
  const box = page.getByRole("checkbox", { name: "Hide from search engines" });
  await expect(box).toBeVisible();
  const field = page.locator(".cms-field").filter({ has: box });
  await expect(field).toHaveAttribute("data-layout", "check");
  const label = (await field.locator(".cms-field-label").boundingBox())!;
  const help = (await field.locator(".cms-field-help").boundingBox())!;
  const drawn = (await field.locator(".cms-checkbox-box").boundingBox())!;
  const lineHeight = await field.locator(".cms-field-label").evaluate((element) => parseFloat(getComputedStyle(element).lineHeight));
  expect(drawn.x + drawn.width).toBeLessThanOrEqual(label.x);
  expect(Math.abs(drawn.y + drawn.height / 2 - (label.y + lineHeight / 2))).toBeLessThanOrEqual(1);
  expect(Math.abs(help.x - label.x)).toBeLessThanOrEqual(1);
  expect(help.y).toBeGreaterThanOrEqual(label.y + label.height - 1);
});

test("ED-5: a list's drag handle is a flat icon button, not the browser's bevelled one", async ({ page }) => {
  await page.goto("/admin/content/blogPost/post-hello");
  const handle = page.getByRole("button", { name: "Move tags 1", exact: true });
  await expect(handle).toBeVisible();
  const look = await handle.evaluate((element) => {
    const style = getComputedStyle(element);
    return { border: style.borderTopStyle, background: style.backgroundColor };
  });
  expect(look).toEqual({ border: "solid", background: "rgba(0, 0, 0, 0)" });
  await expect(handle).toHaveClass(/cms-icon-button/);
});
