import type { Page } from "@playwright/test";
import { expect, test } from "@cms/e2e";

// SAFE-5: every way out of the editor guards unsaved changes. With a save that fails, each one stays, and says why;
// closing or reloading the tab is warned of while anything is unsaved.
const notLeft = (page: Page) => page.getByRole("region", { name: "Notifications" }).locator(".cms-toast").filter({ hasText: "You have unsaved changes" });
/** Whether the page asks the browser to warn before it is closed or reloaded now. */
const warnsOnUnload = (page: Page) =>
  page.evaluate(() => {
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  });
async function staysAt(page: Page, url: string, leave: () => Promise<unknown>) {
  await leave();
  await expect(notLeft(page).last()).toBeVisible();
  await expect.poll(() => page.url()).toBe(url);
}

test("SAFE-5: the page editor, with a save that failed, stays put on the breadcrumb, the command palette and Back, and warns before unload", async ({ page }) => {
  // A page of its own, made from the pages list, so Back is the editor's own navigation.
  await page.goto("/admin");
  await page.getByRole("button", { name: "New page" }).click();
  const dialog = page.getByRole("dialog", { name: "New page" });
  await dialog.getByLabel("Title", { exact: true }).fill(`Leaving ${Date.now().toString(36)}`);
  await dialog.getByRole("button", { name: "Create page" }).click();
  await expect(page).toHaveURL(/\/admin\/pages\/[\w-]{8,}(\?|$)/);
  await expect(page.locator(".cms-save-state")).toHaveText("Saved");
  const url = page.url();
  expect(await warnsOnUnload(page)).toBe(false);

  await page.getByRole("tab", { name: "Page" }).click();
  await page.getByLabel("Title", { exact: true }).fill("");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByRole("status")).toHaveText("Not saved");
  expect(await warnsOnUnload(page)).toBe(true);

  await staysAt(page, url, () => page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link").click());
  await staysAt(page, url, async () => {
    await page.keyboard.press("ControlOrMeta+k");
    await page.getByRole("dialog").getByRole("combobox").fill("Assets");
    await page.keyboard.press("Enter");
  });
  await staysAt(page, url, () => page.goBack());
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue("");

  // Undone, there is nothing to lose: the way out is open, and nothing is saved over the page.
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.getByLabel("Title", { exact: true })).not.toHaveValue("");
  await page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link").click();
  await expect(page).toHaveURL(/\/admin$/);
});

test("SAFE-5: a form with a save that failed stays put on the shell's nav, its back link and Back, and warns before unload", async ({ page }) => {
  await page.goto("/admin/content/category/new");
  await page.getByLabel("Name", { exact: true }).fill("Leaving lamps");
  await page.getByLabel("Slug", { exact: true }).fill(`leaving-${Date.now().toString(36)}`);
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page).toHaveURL(/\/admin\/content\/category\/[\w-]{8,}$/);
  const url = page.url();
  expect(await warnsOnUnload(page)).toBe(false);

  await page.getByLabel("Name", { exact: true }).fill("");
  expect(await warnsOnUnload(page)).toBe(true);
  await staysAt(page, url, () => page.getByRole("navigation", { name: "Content" }).getByRole("link", { name: "All pages" }).click());
  await expect(page.getByRole("status")).toHaveText("Not saved");
  await staysAt(page, url, () => page.getByRole("link", { name: /← / }).click());
  await staysAt(page, url, () => page.goBack());

  // A change that can be saved is saved on the way out.
  await page.getByLabel("Name", { exact: true }).fill("Leaving lamps, renamed");
  await page.getByRole("navigation", { name: "Content" }).getByRole("link", { name: "All pages" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await page.goto(url);
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Leaving lamps, renamed");
});
