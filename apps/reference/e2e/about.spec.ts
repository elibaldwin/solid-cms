import type { APIRequestContext } from "@playwright/test";
import { expect, test } from "@cms/e2e";

// ABOUT, CHANGED and HIST (v10 3.3 and 3.4): a page is edited in one place, its About screen says what there is to
// know about it, and what it shows as changed is what differs from the published version.
const run = Date.now().toString(36);
const call = async (request: APIRequestContext, name: string, ...args: unknown[]) => {
  const response = await request.post(`/admin/api/${name}`, { headers: { "x-cms-editor": "1" }, data: { args } });
  expect(response.ok(), `${name}: ${await response.text()}`).toBe(true);
  return ((await response.json()) as { value: Record<string, unknown> }).value;
};
async function publishedPage(request: APIRequestContext, name: string) {
  const path = `/${name}-${run}`;
  const title = `${name} ${run}`;
  const made = await call(request, "createPage", "landingPage", { title, path });
  const data = { title, path, blocks: [] };
  expect((await call(request, "publishEntry", made.id, data)).ok).toBe(true);
  return { id: made.id as string, path, title };
}

test("ABOUT-1 to ABOUT-4: the About screen shows a page's facts, history, references and redirects, edits none of its fields, and links both ways", async ({ page }) => {
  const made = await publishedPage(page.request, "about-lantern");
  await page.goto(`/admin/pages/${made.id}`);
  // Other addresses aren't on the Page tab (ABOUT-4).
  await expect(page.getByRole("complementary", { name: "Properties" }).getByLabel("Title", { exact: true })).toHaveValue(made.title);
  await expect(page.getByRole("heading", { name: "Other addresses" })).toHaveCount(0);

  // In the top bar, not only in More actions (ABOUT-3).
  await page.getByRole("button", { name: "About this page" }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/content/landingPage/${made.id}$`));
  const about = page.locator(".cms-about");
  await expect(about.getByRole("heading", { name: made.title, level: 1 })).toBeVisible();
  await expect(about.locator(".cms-facts")).toContainText(made.path);
  await expect(about.locator(".cms-facts")).toContainText("Published");
  await expect(about.locator(".cms-facts")).toContainText("Last changed");
  // None of its fields is edited here (ABOUT-1, ABOUT-2).
  await expect(about.getByRole("textbox")).toHaveCount(0);
  await expect(about.getByRole("region", { name: "History" }).locator("tbody tr")).toHaveText([/Current version · version 1/]);
  await expect(about.getByRole("region", { name: "Referenced by" })).toBeVisible();
  await expect(about.getByRole("heading", { name: "Other addresses" })).toBeVisible();
  for (const action of ["Unpublish…", "Duplicate page", "Delete page…"]) await expect(about.getByRole("button", { name: action })).toBeVisible();

  // "Edit page" is the main button, and leads back to the editor.
  await about.getByRole("link", { name: "Edit page" }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/pages/${made.id}(\\?|$)`));

  // Leaving goes back to the list the person came from, every page's here, as it was left (URL-4).
  await page.goto(`/admin?q=${encodeURIComponent(made.title)}`);
  await page.getByRole("link", { name: made.title }).click();
  await page.getByRole("button", { name: "About this page" }).click();
  await page.getByRole("link", { name: "← All pages" }).click();
  await expect(page).toHaveURL(new RegExp(`/admin\\?q=`));
  await expect(page.getByRole("row", { name: new RegExp(made.title) })).toBeVisible();
});

test("CHANGED-1, CHANGED-2, CHANGED-3 and CHANGED-5: Publish and Review changes are offered while the draft differs from what is published, and a draft changed back is no change", async ({ page }) => {
  const made = await publishedPage(page.request, "changed-kettle");
  await page.goto(`/admin/pages/${made.id}`);
  const badge = page.locator(".cms-publication");
  const publish = page.getByRole("button", { name: "Publish", exact: true });
  const review = page.getByRole("button", { name: "Review changes" });
  await expect(badge).toHaveText("Published");
  await expect(publish).toBeDisabled();
  await expect(review).toHaveCount(0);
  await page.getByRole("button", { name: "More actions" }).click();
  await expect(page.getByRole("menuitem", { name: "See what changed" })).toBeDisabled();
  await page.keyboard.press("Escape");

  const title = page.getByRole("complementary", { name: "Properties" }).getByLabel("Title", { exact: true });
  await title.fill(`${made.title}, steel`);
  await expect(page.getByRole("status")).toHaveText("Saved");
  await expect(badge).toHaveText("Published · unpublished changes");
  await expect(publish).toBeEnabled();
  // In plain sight beside Publish.
  await review.click();
  const dialog = page.getByRole("dialog", { name: /^What changed in/ });
  await expect(dialog.getByRole("list", { name: "Changes" })).toContainText("steel");
  await dialog.getByRole("button", { name: "Close" }).click();

  // Changed back: the draft equals what is published, so it is no change anywhere.
  await title.fill(made.title);
  await expect(page.getByRole("status")).toHaveText("Saved");
  await expect(badge).toHaveText("Published");
  await expect(publish).toBeDisabled();
  await expect(review).toHaveCount(0);
  const loaded = await call(page.request, "loadPage", made.id);
  expect(loaded.draft).toBe(false);
  await page.goto(`/admin?q=${encodeURIComponent(made.title)}`);
  await expect(page.getByRole("row", { name: new RegExp(made.title) })).not.toContainText("unpublished changes");
  // Publishing anyway records no version (CHANGED-3).
  expect((await call(page.request, "publishEntry", made.id, { title: made.title, path: made.path, blocks: [] })).ok).toBe(true);
  const entry = await call(page.request, "loadEntry", made.id);
  expect((entry.versions as unknown[]).length).toBe(1);
});
