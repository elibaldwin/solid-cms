import type { APIRequestContext, Page } from "@playwright/test";
import { expect, test } from "@cms/e2e";

// CONFIRM (v10 3.16): Publish asks first, in one dialog that says what goes live, and removing a redirect asks too.
const run = Date.now().toString(36);
const call = async (request: APIRequestContext, name: string, ...args: unknown[]) => {
  const response = await request.post(`/admin/api/${name}`, { headers: { "x-cms-editor": "1" }, data: { args } });
  expect(response.ok(), `${name}: ${await response.text()}`).toBe(true);
  return ((await response.json()) as { value: Record<string, unknown> }).value;
};
const asking = (page: Page) => page.getByRole("dialog", { name: /^Publish “/ });

test("CONFIRM-1: the bar's Publish asks first, says a first publish puts the page at its address, and publishes on the second press only", async ({ page }) => {
  const path = `/confirm-heron-${run}`;
  const made = await call(page.request, "createPage", "landingPage", { title: `Heron ${run}`, path });
  await page.goto(`/admin/pages/${made.id}`);
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(asking(page)).toHaveAccessibleName(`Publish “Heron ${run}”?`);
  await expect(asking(page)).toContainText(`This page isn't live yet. Publishing puts it at ${path}.`);
  await asking(page).getByRole("button", { name: "Cancel" }).click();
  await expect(asking(page)).toHaveCount(0);
  await expect(page.locator(".cms-publication")).toHaveText("Draft");
  expect((await page.request.get(path)).status()).toBe(404);

  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await asking(page).getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.locator(".cms-publication")).toHaveText("Published");
  expect((await page.request.get(path)).status()).toBe(200);

  // Changes to what is live are counted, and the review it offers has the second Publish.
  const title = page.getByRole("complementary", { name: "Properties" }).getByLabel("Title", { exact: true });
  await title.fill(`Heron ${run}, grey`);
  await expect(page.getByRole("status")).toHaveText("Saved");
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(asking(page)).toContainText("1 change goes live.");
  await asking(page).getByRole("button", { name: "Review changes" }).click();
  const review = page.getByRole("dialog", { name: /^What changed/ });
  await review.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(review).toHaveCount(0);
  await expect(page.locator(".cms-publication")).toHaveText("Published");
  await expect.poll(async () => (await page.request.get(path)).text()).toContain("grey");

  // "Publish…" in More actions is the same dialog; "Review and publish…" is gone, and the bar's review has no Publish.
  await title.fill(`Heron ${run}, blue`);
  await expect(page.getByRole("status")).toHaveText("Saved");
  await page.getByRole("button", { name: "More actions" }).click();
  await expect(page.getByRole("menuitem", { name: "Review and publish…" })).toHaveCount(0);
  await page.getByRole("menuitem", { name: "Publish…", exact: true }).click();
  await expect(asking(page)).toContainText("1 change goes live.");
  await asking(page).getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Review changes" }).click();
  await expect(review.getByRole("list", { name: "Changes" })).toBeVisible();
  await expect(review.getByRole("button", { name: "Publish", exact: true })).toHaveCount(0);
});

test("CONFIRM-1: an entry's form asks first too", async ({ page }) => {
  await page.goto("/admin/content/author/new");
  await page.getByLabel("Name", { exact: true }).fill(`Ada ${run}`);
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page.getByRole("heading", { name: "Edit author" })).toBeVisible();
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(asking(page)).toContainText("This author isn't live yet. Publishing makes it live.");
  await asking(page).getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.locator(".cms-publication")).toHaveText("Published");
  await expect(page.getByRole("status")).toHaveText("Saved");
  await page.getByLabel("Bio", { exact: true }).fill("Wrote the first program.");
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(asking(page)).toContainText("1 change goes live.");
  await asking(page).getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.locator(".cms-publication")).toHaveText("Published");
});

test("CONFIRM-2: removing a redirect asks first, naming the address and where it leads", async ({ page, request }) => {
  const from = `/confirm-old-${run}`;
  expect((await call(page.request, "addRedirect", from, "https://example.org/wader")).ok).toBe(true);
  await page.goto(`/admin/redirects?q=${encodeURIComponent(from)}`);
  await page.getByRole("button", { name: `Remove the redirect from ${from}` }).click();
  const asking = page.getByRole("dialog", { name: `Remove the redirect from ${from}?` });
  await expect(asking).toContainText(`Visitors to ${from} are sent to https://example.org/wader.`);
  await asking.getByRole("button", { name: "Cancel" }).click();
  expect((await request.get(from, { maxRedirects: 0 })).status()).toBe(301);
  await page.getByRole("button", { name: `Remove the redirect from ${from}` }).click();
  await asking.getByRole("button", { name: "Remove redirect" }).click();
  await expect(page.getByText("Redirect removed")).toBeVisible();
  expect((await request.get(from, { maxRedirects: 0 })).status()).toBe(404);
});
