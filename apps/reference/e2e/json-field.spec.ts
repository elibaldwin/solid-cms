import type { Page } from "@playwright/test";
import { expect, test } from "@cms/e2e";

// WIDE-2: the editor's JSON field follows its value as a whole, so a block holding thousands of values in it tracks none
// of them one by one, and an edit, its undo and its redo each still show in the field and in the preview.
const run = Date.now().toString(36);
const call = async (page: Page, name: string, ...args: unknown[]) => {
  const response = await page.request.post(`/admin/api/${name}`, { headers: { "x-cms-editor": "1" }, data: { args } });
  expect(response.ok(), `${name}: ${await response.text()}`).toBe(true);
  return ((await response.json()) as { value: Record<string, unknown> }).value;
};

test("WIDE-2: a block's JSON of 4,000 values, selected, raises no fan-in warning, and an edit, its undo and its redo each show in the field and in the preview", async ({ page }) => {
  const rows = Array.from({ length: 1000 }, (_, at) => ({ name: `Row ${at + 1}`, value: at, year: 2000 + (at % 25), kept: at % 2 === 0 }));
  const data = { title: `Data ${run}`, path: `/data-${run}` };
  const made = await call(page, "createPage", "landingPage", data);
  await call(page, "saveDraft", made.id, { ...data, blocks: [{ id: `data-${run}`, type: "DataSummary", props: { data: { title: "Tides", rows } } }] });
  const fanIn: string[] = [];
  page.on("console", (message) => {
    if (message.text().includes("HUGE_FAN_IN")) fanIn.push(message.text().split("\n")[0]!);
  });

  await page.goto(`/admin/pages/${made.id}`);
  const shown = page.frameLocator('iframe[title="Preview"]').locator(".data-summary");
  await expect(shown.locator("figcaption")).toHaveText("Tides");
  await expect(shown.locator("p")).toHaveText("1000 rows");
  await page.getByRole("treeitem", { name: /Data summary/ }).click();
  const field = page.getByRole("textbox", { name: "Data", exact: true });
  await expect(field).toHaveValue(/"title": "Tides"/);

  // Typing 97,000 characters takes Playwright half a minute: the new text is put in as a paste leaves it, and committed.
  await field.evaluate((element, text) => {
    (element as HTMLTextAreaElement).value = text;
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
  }, (await field.inputValue()).replace('"title": "Tides"', '"title": "Tides, edited"'));
  await expect(shown.locator("figcaption")).toHaveText("Tides, edited");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(field).toHaveValue(/"title": "Tides"/);
  await expect(shown.locator("figcaption")).toHaveText("Tides");
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(field).toHaveValue(/"title": "Tides, edited"/);
  await expect(shown.locator("figcaption")).toHaveText("Tides, edited");

  await page.evaluate(() => new Promise(requestAnimationFrame));
  expect(fanIn).toEqual([]);
});
