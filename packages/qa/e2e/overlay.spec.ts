import { expect, test } from "@playwright/test";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import type { Comment } from "../src/types";

const dir = process.env.QA_E2E_DIR!;
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

test.afterAll(() => rmSync(dir, { recursive: true, force: true }));

test("QA-2, QA-3 and QA-6: a comment on a picked element, with a pasted image, lands in the round's file with its context", async ({ page }) => {
  const refused: string[] = [];
  page.on("console", (message) => {
    if (message.text().includes("Content Security Policy")) refused.push(message.text());
  });
  await page.goto("/");
  await page.getByRole("button", { name: "QA comments" }).click();
  await page.getByRole("button", { name: "New comment" }).click();
  await expect(page.getByText("Click an element to comment on it.")).toBeVisible();

  await page.getByRole("button", { name: "Go", exact: true }).click();
  // The click picked the button without reaching the page.
  await expect(page).toHaveTitle("Upstream");
  await expect(page.locator("[data-qa-form] code")).toHaveText('button[data-action="go"]');

  const text = page.getByRole("textbox", { name: "Comment" });
  await text.fill("The Go button does nothing.");
  await page.getByText("UX", { exact: true }).click();
  await page.getByRole("combobox", { name: "Severity" }).selectOption("high");
  await text.evaluate((element, png) => {
    const data = new DataTransfer();
    data.items.add(new File([Uint8Array.from(atob(png), (char) => char.charCodeAt(0))], "shot.png", { type: "image/png" }));
    element.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true, composed: true }));
  }, PNG);
  await expect(page.locator("[data-qa-form] .thumb img")).toHaveCount(1);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("status")).toHaveText("Saved.");
  await expect(page.getByText("The Go button does nothing.")).toBeVisible();

  const lines = readFileSync(join(dir, "round-1", "comments.ndjson"), "utf8").trim().split("\n");
  expect(lines).toHaveLength(1);
  const comment = JSON.parse(lines[0]!) as Comment;
  expect(comment).toMatchObject({ app: "demo", kind: "ux", severity: "high", text: "The Go button does nothing.", flow: null });
  expect(comment.context).toMatchObject({ app: "demo", title: "Upstream", screen: { name: "site" }, element: { selector: 'button[data-action="go"]', text: "Go" } });
  expect(comment.context.element!.marks).toEqual([
    { element: "button", attributes: { "data-action": "go" } },
    { element: "section", attributes: { "data-block": "hero", "aria-label": "Hero" } },
  ]);
  expect(comment.context.logs).toContainEqual(expect.objectContaining({ level: "error", message: "upstream failed on load: 42" }));
  expect(comment.context.logs).toContainEqual(expect.objectContaining({ level: "warn", message: "a warning in the frame", frame: true }));
  expect(comment.images).toHaveLength(1);
  expect(readFileSync(join(dir, "round-1", "images", comment.images[0]!)).toString("base64")).toBe(PNG);
  expect(existsSync(join(dir, "round-1", "images"))).toBe(true);
  expect(refused).toEqual([]);
});
