import type { Page } from "@playwright/test";
import { expect, publish, test } from "@cms/e2e";

/** A new page of its own, made in the editor and left open there. */
async function newPage(page: Page, title: string, path: string): Promise<void> {
  await page.goto("/admin");
  await page.getByRole("button", { name: "New page" }).click();
  const dialog = page.getByRole("dialog", { name: "New page" });
  await dialog.getByLabel("Title", { exact: true }).fill(title);
  await dialog.getByLabel("Address", { exact: true }).fill(path);
  await dialog.getByRole("button", { name: "Create page" }).click();
  await expect(page).toHaveURL(/\/admin\/pages\/[\w-]{8,}(\?|$)/);
}

/** Schedules a change from the page's menu, and closes the dialog. */
async function scheduleFromMenu(page: Page, change: "publish" | "unpublish", when: string): Promise<void> {
  await page.getByRole("button", { name: "More actions" }).click();
  await page.getByRole("menuitem", { name: "Schedule…" }).click();
  const scheduling = page.getByRole("dialog", { name: "Schedule" });
  await expect(scheduling.getByText("Publishes the draft as it stands at that time, including any edits made before then.")).toBeVisible();
  await scheduling.getByLabel("Change").selectOption(change);
  await scheduling.getByLabel("When").fill(when);
  await scheduling.getByRole("button", { name: "Schedule", exact: true }).click();
  await expect(scheduling.getByRole("list", { name: "Scheduled" })).toBeVisible();
  await scheduling.getByRole("button", { name: "Done" }).click();
}

// PLAT-12: publishing and unpublishing at a set time, done by the server's scheduler (every second in these tests).
test("PLAT-12, SCHED-6 to SCHED-8: a page is scheduled from its menu, never for a past time and one publish at most, listed by its title on the Scheduled screen, cancelled there, and published when due", async ({ page, request }) => {
  const stamp = Date.now().toString(36);
  // SCHED-8: quotes, an ampersand and angle brackets, as the QA's title had.
  const title = `Equinox “launch” & <tags> ${stamp}`;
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

  // Everything scheduled, in one place, soonest first, a page never published named by its draft's title (SCHED-8). The
  // unpublish is cancelled there.
  await page.goto("/admin/scheduled");
  const rows = page.locator("tbody tr").filter({ hasText: title });
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText("Publish");
  await expect(rows.nth(1)).toContainText("Unpublish");
  await rows.nth(1).getByRole("button", { name: "Remove schedule" }).click();
  await expect(rows).toHaveCount(1);
  await rows.first().getByRole("link", { name: title }).click();
  await expect(page).toHaveURL(/\/admin\/pages\//);

  // SCHED-6: a time that has passed isn't scheduled.
  scheduling = await schedule("publish", "2020-01-01T00:00");
  await expect(scheduling.getByText("Pick a time in the future.")).toBeVisible();
  const listed = scheduling.getByRole("list", { name: "Scheduled" }).getByRole("listitem");
  await expect(listed).toHaveText([/^Publish .*Mar.*2030/]);
  // SCHED-7: another publish replaces the one that stands, and the dialog says so first.
  await scheduling.getByLabel("When").fill("2030-04-01T09:00");
  await expect(scheduling.getByText(/^This replaces the publish scheduled for .*Mar.*2030/)).toBeVisible();
  await scheduling.getByRole("button", { name: "Schedule", exact: true }).click();
  await expect(listed).toHaveText([/^Publish .*Apr.*2030/]);
  await scheduling.getByRole("button", { name: "Done" }).click();

  // When its time comes, the server publishes the page by itself, and it is gone from the list.
  const id = decodeURIComponent(new URL(page.url()).pathname.split("/").pop()!);
  const soon = await page.request.post("/admin/api/scheduleChange", { headers: { "x-cms-editor": "1" }, data: { args: [id, "publish", new Date(Date.now() + 2_000).toISOString()] } });
  expect(await soon.json()).toEqual({ value: { ok: true } });
  await expect.poll(async () => (await request.get(`/equinox-launch-${stamp}`)).status(), { timeout: 15_000 }).toBe(200);
  await page.goto("/admin/scheduled");
  await expect(page.getByRole("heading", { name: "Scheduled", level: 1 })).toBeVisible();
  await expect(page.locator("tbody tr").filter({ hasText: title })).toHaveCount(0);
});

test("SCHED-1, SCHED-2: a scheduled page says so, its status opens its schedule, and the Scheduled screen moves, removes and publishes it now", async ({ page, request }) => {
  const stamp = Date.now().toString(36);
  const title = `Solstice sale ${stamp}`;
  const path = `/solstice-sale-${stamp}`;
  await newPage(page, title, path);
  await scheduleFromMenu(page, "publish", "2030-03-20T09:00");

  // The page editor's status says when, and opens the schedule to change it.
  const status = page.locator(".cms-publication");
  await expect(status).toHaveText(/^Scheduled · publishes .*Mar.*2030/);
  await page.getByRole("button", { name: /^Scheduled · publishes/ }).click();
  const scheduling = page.getByRole("dialog", { name: "Schedule" });
  await scheduling.getByRole("button", { name: /^Reschedule publish/ }).click();
  await expect(scheduling.getByLabel("When")).toHaveValue("2030-03-20T09:00");
  await scheduling.getByLabel("When").fill("2030-04-01T09:00");
  await scheduling.getByRole("button", { name: "Save change" }).click();
  await expect(scheduling.getByRole("list", { name: "Scheduled" }).getByRole("listitem")).toHaveText([/^Publish .*Apr.*2030/]);
  await scheduling.getByRole("button", { name: "Done" }).click();
  await expect(status).toHaveText(/^Scheduled · publishes .*Apr.*2030/);

  // The pages list says so too.
  await page.goto("/admin");
  await page.getByRole("searchbox", { name: "Search pages" }).fill(stamp);
  await expect(page.getByRole("row").filter({ hasText: title }).locator(".cms-badge")).toHaveText(/^Scheduled · publishes .*Apr.*2030/);

  // On the Scheduled screen: removed, and back with the toast's Undo.
  await page.goto("/admin/scheduled");
  const row = page.locator("tbody tr").filter({ hasText: title });
  await row.getByRole("button", { name: "Remove schedule" }).click();
  await expect(row).toHaveCount(0);
  const toasts = page.getByRole("region", { name: "Notifications" });
  await toasts.locator(".cms-toast").filter({ hasText: "Schedule removed" }).getByRole("button", { name: "Undo" }).click();
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("2030");

  // Rescheduled from its row, in the dialog filled in with it.
  await row.getByRole("button", { name: "Reschedule" }).click();
  await expect(scheduling.getByLabel("When")).toHaveValue("2030-04-01T09:00");
  await scheduling.getByLabel("When").fill("2030-05-01T09:00");
  await scheduling.getByRole("button", { name: "Save change" }).click();
  await expect(scheduling).toBeHidden();
  await expect(row).toContainText("May");

  // Published now, and off the list.
  expect((await request.get(path)).status()).toBe(404);
  await row.getByRole("button", { name: "Publish now" }).click();
  await expect(row).toHaveCount(0);
  expect((await request.get(path)).status()).toBe(200);
});

test("UNDO-1, UNDO-2, SCHED-5: discarding asks first, naming the last publish and the scheduled publish; Undo brings both back, and so does the history", async ({ page }) => {
  const stamp = Date.now().toString(36);
  const title = `Harvest fair ${stamp}`;
  await newPage(page, title, `/harvest-fair-${stamp}`);
  await publish(page);
  const status = page.locator(".cms-publication");
  await expect(status).toHaveText("Published");
  await page.getByRole("tab", { name: "Page" }).click();
  await page.getByLabel("Title", { exact: true }).fill(`${title}, rewritten`);
  await expect(page.locator(".cms-save-state")).toHaveText("Saved", { timeout: 10_000 });
  await expect(status).toHaveText("Published · unpublished changes");
  await scheduleFromMenu(page, "publish", "2030-09-22T09:00");

  const discard = async () => {
    await page.getByRole("button", { name: "More actions" }).click();
    await page.getByRole("menuitem", { name: "Discard draft" }).click();
    const asking = page.getByRole("dialog", { name: "Discard unpublished changes?" });
    await expect(asking).toContainText(/last published on .*\d{4}/);
    await expect(asking.getByRole("list", { name: "Scheduled publishes removed" })).toHaveText(/Publish .*Sep.*2030/);
    await asking.getByRole("button", { name: "Discard draft", exact: true }).click();
    await expect(status).toHaveText("Published");
    await expect(page.getByLabel("Title", { exact: true })).toHaveValue(title);
  };
  // Asked first: cancelling leaves everything as it was.
  await page.getByRole("button", { name: "More actions" }).click();
  await page.getByRole("menuitem", { name: "Discard draft" }).click();
  await page.getByRole("dialog", { name: "Discard unpublished changes?" }).getByRole("button", { name: "Cancel" }).click();
  await expect(status).toHaveText(/^Scheduled · publishes/);

  await discard();
  const toast = page.getByRole("region", { name: "Notifications" }).locator(".cms-toast").filter({ hasText: "Draft discarded" });
  await toast.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue(`${title}, rewritten`);
  await expect(status).toHaveText(/^Scheduled · publishes .*Sep.*2030/);

  // Discarded again, the draft is in the page's history, and restored from there like any version.
  await discard();
  await page.getByRole("button", { name: "About this page" }).click();
  const versions = page.getByRole("region", { name: "History" });
  const discarded = versions.locator("tbody tr").filter({ hasText: "Discarded draft" });
  await expect(discarded).toHaveCount(2);
  await discarded.last().getByRole("button", { name: /^Restore/ }).click();
  await expect(page.getByRole("region", { name: "Notifications" })).toContainText(/Version \d+ is now the draft/);
  await page.getByRole("link", { name: "Edit page" }).click();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue(`${title}, rewritten`);
  await expect(page.locator(".cms-publication")).toHaveText("Published · unpublished changes");
});
