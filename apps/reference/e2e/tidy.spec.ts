import { expect, test } from "@cms/e2e";

// The editor's own UI, tidied after QA round 1 (M33). The check any screen can take is in tidy.ts and runs on every
// screen ui.spec.ts visits. ED-3, ED-4 and ED-5 were alignment and look, retired under GATE-5 (FINDINGS, v6).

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
  const address = row.locator("td").nth(2).locator(".cms-truncate");
  await expect(address).toHaveText(path);
  // An address is cut in its middle, so the part that overflows is the one before its last two parts.
  expect(await address.evaluate((element) => [element, ...element.querySelectorAll("span")].some((each) => each.scrollWidth > each.clientWidth))).toBe(true);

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
  await expect(page.getByRole("navigation", { name: "Content" }).getByRole("link", { name: "Products" }).locator("svg")).toHaveCount(1);
});
