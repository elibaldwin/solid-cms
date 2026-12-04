import { execFileSync } from "node:child_process";
import { e2eDatabase, expect, openEditor, outlineRow, test } from "@cms/e2e";

// WIDE-1: what a page draws from a question's places, and a chart's data, is derived once and not followed value by
// value, so the preview of a large answer raises no fan-in warning (Solid's, from 2,000 values in one computation).
test("WIDE-1: the preview of an answer whose question has 640 places draws its picker, card, table and chart with no computation tracking thousands of values", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  const id = execFileSync("bun", ["e2e/derived-once-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" }).toString().trim().split("\n").at(-1)!;
  const fanIn: string[] = [];
  page.on("console", (message) => {
    if (message.text().includes("HUGE_FAN_IN")) fanIn.push(message.text().split("\n")[0]!);
  });
  const frame = await openEditor(page, id, { fresh: true });
  await frame.getByRole("heading", { level: 1 }).getByRole("button", { name: "Choose a location" }).click();
  const sheet = frame.getByRole("dialog", { name: "Choose a location" }).first();
  await expect(sheet.getByRole("navigation", { name: "Choose a location" }).locator("summary")).toHaveText(["County"]);
  await sheet.getByRole("textbox", { name: "Search" }).fill("lake 612");
  await expect(sheet.getByRole("navigation", { name: "Matches" }).getByRole("link")).toHaveText(["Lake 612 County, MN"]);
  await page.keyboard.press("Escape");
  await expect(frame.getByRole("button", { name: "Find new location" })).toBeVisible();
  await expect(frame.locator(".uf-table").first().getByRole("link", { name: "Lake 2 County, MN" })).toHaveAttribute("href", "/answers/how-far-is-the-lake/county/lake-2-county-mn");
  await expect(frame.locator(".uf-chart-downloads a", { hasText: "Download CSV" })).toHaveCount(1);
  await frame.evaluate(() => new Promise(requestAnimationFrame));
  expect(fanIn).toEqual([]);
  // A block's JSON is read as a plain copy on each edit, which replaces it whole: the preview still follows it.
  await outlineRow(page, "Table").nth(1).click();
  const json = page.getByRole("textbox", { name: /table content/i });
  await json.fill((await json.inputValue()).replace('"Three lakes"', '"Three lakes, edited"'));
  await json.blur();
  await expect(frame.locator(".uf-table-title", { hasText: "Three lakes, edited" })).toBeVisible();
});
