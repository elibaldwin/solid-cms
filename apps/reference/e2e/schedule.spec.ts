import { expect, test } from "./fixtures";

// PLAT-12: publishing and unpublishing at a set time, done by the server's scheduler (every second in these tests).
test("PLAT-12: a page is scheduled from its menu, listed on the Scheduled screen, cancelled there, and published when due", async ({ page, request }) => {
  const stamp = Date.now().toString(36);
  const title = `Equinox launch ${stamp}`;
  await page.goto("/admin");
  await page.getByRole("button", { name: "New page" }).click();
  const dialog = page.getByRole("dialog", { name: "New page" });
  await dialog.getByLabel("Title", { exact: true }).fill(title);
  await dialog.getByLabel("Address", { exact: true }).fill(`/equinox-launch-${stamp}`);
  await dialog.getByRole("button", { name: "Create page" }).click();
  await expect(page).toHaveURL(/\/admin\/pages\/[\w-]{8,}(\?|$)/);
  expect((await request.get(`/equinox-launch-${stamp}`)).status()).toBe(404);

  // Two changes far ahead: a publish and, later, an unpublish.
  const schedule = async (change: string, when: string) => {
    await page.getByRole("button", { name: "More actions" }).click();
    await page.getByRole("menuitem", { name: "Schedule…" }).click();
    const scheduling = page.getByRole("dialog", { name: "Schedule" });
    await scheduling.getByLabel("Change").selectOption(change);
    await scheduling.getByLabel("When").fill(when);
    await scheduling.getByRole("button", { name: "Schedule", exact: true }).click();
    return scheduling;
  };
  let scheduling = await schedule("publish", "2030-03-20T09:00");
  await expect(scheduling.getByRole("list", { name: "Scheduled" }).getByRole("listitem")).toHaveText([/^Publish .*2030/]);
  await scheduling.getByRole("button", { name: "Done" }).click();
  scheduling = await schedule("unpublish", "2030-06-21T09:00");
  await expect(scheduling.getByRole("list", { name: "Scheduled" }).getByRole("listitem")).toHaveText([/^Publish .*Mar.*2030/, /^Unpublish .*Jun.*2030/]);
  await scheduling.getByRole("button", { name: "Done" }).click();

  // Everything scheduled, in one place, soonest first. The unpublish is cancelled there.
  await page.goto("/admin/scheduled");
  const rows = page.locator("tbody tr").filter({ hasText: title });
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText("Publish");
  await expect(rows.nth(1)).toContainText("Unpublish");
  await rows.nth(1).getByRole("button", { name: "Cancel" }).click();
  await expect(rows).toHaveCount(1);
  await rows.first().getByRole("link", { name: title }).click();
  await expect(page).toHaveURL(/\/admin\/pages\//);

  // A time already past is due at once: the server publishes the page by itself, and it is gone from the list.
  scheduling = await schedule("publish", "2020-01-01T00:00");
  await expect.poll(async () => (await request.get(`/equinox-launch-${stamp}`)).status(), { timeout: 15_000 }).toBe(200);
  await scheduling.getByRole("button", { name: "Done" }).click();
  await page.goto("/admin/scheduled");
  await expect(page.locator("tbody tr").filter({ hasText: title })).toHaveText([/Publish/]);
  await expect(page.locator("tbody tr").filter({ hasText: title })).toContainText("2030");
});
