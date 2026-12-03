import { expect, test } from "@cms/e2e";

// MODEL-3 and EDIT-5 (TEST-4): the date, date-and-time, token and JSON inputs (the core token input: the site's
// swatch plugin takes color tokens), driven as an editor drives them, saved,
// and read back from the server. The browser is on Pacific time (TZ-1).
test.use({ timezoneId: "America/Los_Angeles" });
test("MODEL-3 and EDIT-5: a date, a date and time, a token and JSON are entered, checked, saved and read back", async ({ page }) => {
  await page.goto("/admin/content/notice/new");
  await page.getByLabel("Title", { exact: true }).fill(`Notice ${Date.now().toString(36)}`);
  await page.getByLabel("Starts at", { exact: true }).fill("2026-05-01T09:30");
  await page.getByLabel("On", { exact: true }).fill("2026-05-02");
  await page.getByLabel("Gap", { exact: true }).selectOption("spacing.4");
  // JSON that doesn't parse is said and not applied; JSON that does is the value.
  const data = page.getByLabel("Data", { exact: true });
  await data.fill("{ not json");
  await data.blur();
  await expect(page.getByText("Invalid JSON", { exact: true })).toBeVisible();
  await data.fill('{"seats": 40, "tags": ["a"]}');
  await data.blur();
  await expect(page.getByText("Invalid JSON", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page).toHaveURL(/\/admin\/content\/notice\/[\w-]{8,}$/);

  // What the server stored, and what the inputs show for it after a reload.
  const id = new URL(page.url()).pathname.split("/").pop();
  const stored = (await (await page.request.post("/admin/api/loadEntry", { headers: { "x-cms-editor": "1" }, data: { args: [id] } })).json()) as { value: { data: Record<string, unknown> } };
  expect(stored.value.data).toMatchObject({ on: "2026-05-02", gap: { token: "spacing.4" }, data: { seats: 40, tags: ["a"] } });
  // The time is entered in the editor's own zone, which the field names, and kept as an instant.
  expect(new Date(String(stored.value.data.startsAt)).toISOString()).toBe("2026-05-01T16:30:00.000Z");
  await page.reload();
  await expect(page.getByLabel("Starts at", { exact: true })).toHaveValue("2026-05-01T09:30");
  await expect(page.getByText("Pacific time (UTC−7)")).toBeVisible();
  await expect(page.getByLabel("On", { exact: true })).toHaveValue("2026-05-02");
  await expect(page.getByLabel("Gap", { exact: true })).toHaveValue("spacing.4");
  // The database keeps an object's keys in an order of its own, so the value is compared, not the text.
  await expect.poll(async () => JSON.parse((await page.getByLabel("Data", { exact: true }).inputValue()) || "null") as unknown).toEqual({ seats: 40, tags: ["a"] });
});
