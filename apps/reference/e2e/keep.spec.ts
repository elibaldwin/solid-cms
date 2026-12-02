import type { Page } from "@playwright/test";
import { expect, test } from "@cms/e2e";

// KEEP-1 to KEEP-3: a page's editor is kept while the person looks elsewhere, Back finds it as it was, and it is never
// shown stale.
const run = Date.now().toString(36);
const call = async (page: Page, name: string, ...args: unknown[]) => {
  const response = await page.request.post(`/admin/api/${name}`, { headers: { "x-cms-editor": "1" }, data: { args } });
  expect(response.ok(), `${name}: ${await response.text()}`).toBe(true);
  return ((await response.json()) as { value: Record<string, unknown> }).value;
};
async function makePage(page: Page, name: string) {
  const data = { title: `${name} ${run}`, path: `/${name.toLowerCase().replaceAll(" ", "-")}-${run}` };
  const made = await call(page, "createPage", "landingPage", data);
  await call(page, "saveDraft", made.id, { ...data, blocks: [{ id: `hero-${run}`, type: "Hero", props: { title: "Kept" } }] });
  return { id: made.id as string, data };
}
const preview = (page: Page) => page.frameLocator('iframe[title="Preview"]');
/** Counts the editor's page loads from here on. */
function countLoads(page: Page) {
  const seen = { loads: 0 };
  page.on("request", (request) => {
    if (request.url().endsWith("/admin/api/loadPage")) seen.loads += 1;
  });
  return seen;
}

test("KEEP-1 and KEEP-2: Back from a list finds the editor as it was, with no loading, and the list never sees it", async ({ page }) => {
  const { id, data } = await makePage(page, "Kept page");
  await page.goto(`/admin/pages/${id}`);
  await expect(preview(page).locator("main")).toBeAttached();
  await page.getByRole("treeitem", { name: /Hero/ }).click();
  await page.getByRole("combobox", { name: "Zoom" }).selectOption({ label: "50%" });
  // The preview's document is the same one when the editor comes back.
  await page.frameLocator('iframe[title="Preview"]').locator("body").evaluate(() => void ((window as Window & { kept?: string }).kept = "yes"));
  const seen = countLoads(page);

  await page.locator(".cms-crumb-home").click();
  await expect(page.getByRole("heading", { name: "Pages", level: 1 })).toBeVisible();
  const kept = page.locator(".cms-kept");
  await expect(kept).toHaveAttribute("inert", "");
  expect(await kept.evaluate((element) => getComputedStyle(element).visibility)).toBe("hidden");
  // The keys are the list's: "?" opens its shortcuts, and the kept editor's stay shut.
  await page.keyboard.press("Shift+Slash");
  await expect(page.getByRole("dialog", { name: "Keyboard shortcuts" })).toHaveCount(1);
  await expect(kept.locator("dialog[open]")).toHaveCount(0);
  await page.keyboard.press("Escape");
  // The list works as ever, the page's address in it included.
  await page.getByRole("searchbox", { name: "Search pages" }).fill(data.title);
  await expect(page.getByRole("link", { name: data.title, exact: true })).toBeVisible();

  await page.goBack();
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`/admin/pages/${id}`));
  await expect(kept).not.toHaveAttribute("inert");
  await expect(page.getByRole("treeitem", { name: /Hero/ })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("combobox", { name: "Zoom" })).toHaveValue(/0?\.5|50/);
  expect(await preview(page).locator("body").evaluate(() => (window as Window & { kept?: string }).kept)).toBe("yes");
  expect(seen.loads).toBe(0);
  await expect(page.locator(".cms-kept")).toHaveCount(1);

  // Saved and published here, then away and back: nothing changed that this copy doesn't know.
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.locator(".cms-topbar .cms-publication")).toHaveText("Published");
  await page.locator(".cms-crumb-home").click();
  await page.goBack();
  await expect(kept).not.toHaveAttribute("inert");
  await page.waitForTimeout(500);
  expect(seen.loads).toBe(0);
  await expect(page.getByText("changed while you were away")).toHaveCount(0);

  // Changed by someone else while away: loaded again, and said so.
  await page.locator(".cms-crumb-home").click();
  await call(page, "saveDraft", id, { ...data, title: `Retitled ${run}`, blocks: [{ id: `hero-${run}`, type: "Hero", props: { title: "Kept" } }] });
  await page.goBack();
  await expect(page.getByText("This page changed while you were away, so it was loaded again.")).toBeVisible();
  await expect(page.locator(".cms-topbar").getByRole("heading", { level: 1 })).toHaveText(`Retitled ${run}`);
  expect(seen.loads).toBe(1);

  // Deleted while away: the list, and why.
  await page.locator(".cms-crumb-home").click();
  await call(page, "deleteEntry", id);
  await page.goBack();
  await expect(page.getByText(`“Retitled ${run}” was deleted.`)).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/?$/);
  await expect(page.locator(".cms-kept")).toHaveCount(0);
});

test("KEEP-3: one editor is kept, the last opened, and it is let go after it has been away for the configured time", async ({ page }) => {
  await page.clock.install();
  const first = await makePage(page, "First kept");
  const second = await makePage(page, "Second kept");
  await page.goto(`/admin/pages/${first.id}`);
  await expect(preview(page).locator("main")).toBeAttached();
  await page.goto(`/admin/pages/${second.id}`);
  await expect(preview(page).locator("main")).toBeAttached();
  await expect(page.locator(".cms-kept")).toHaveCount(1);
  await page.locator(".cms-crumb-home").click();
  await expect(page.getByRole("heading", { name: "Pages", level: 1 })).toBeVisible();
  await expect(page.locator(".cms-kept")).toHaveCount(1);
  // Thirty minutes away, the reference's setting by default.
  await page.clock.fastForward("29:00");
  await expect(page.locator(".cms-kept")).toHaveCount(1);
  await page.clock.fastForward("02:00");
  await expect(page.locator(".cms-kept")).toHaveCount(0);
  const seen = countLoads(page);
  await page.goBack();
  await expect(preview(page).locator("main")).toBeAttached();
  // Built again, with one load: the frame's page can be there before the load is asked for.
  await expect.poll(() => seen.loads).toBe(1);
});
