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

test("QAT-1, QAT-2 and QAT-3: inside a modal dialog the overlay picks and saves; the panel never scrolls sideways; the scheme is the one on screen", async ({ page }) => {
  // The system prefers dark, but the invented app has no dark styles: what shows is light.
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await page.getByRole("button", { name: "Open the dialog" }).click();
  const dialog = page.getByRole("dialog", { name: "A modal" });
  await expect(dialog).toBeVisible();
  // The overlay has moved into the dialog: drawn above it, and not inert.
  await expect(dialog.locator("[data-qa-overlay]")).toHaveCount(1);
  await page.getByRole("button", { name: "QA comments" }).click();
  await page.getByRole("button", { name: "New comment" }).click();
  await dialog.getByText("Inside the dialog").click();
  await expect(dialog).toBeVisible();
  const text = page.getByRole("textbox", { name: "Comment" });
  await page.setViewportSize({ width: 1280, height: 520 });
  await text.fill(Array.from({ length: 14 }, (_, line) => `Line ${line}: a long comment that goes on and on past the panel's width`).join("\n") + "\nand a word without breaks: " + "x".repeat(120));
  const panel = page.locator("[data-qa-overlay] .panel").or(page.locator(".panel")).first();
  const widths = await panel.evaluate((element) => [element.scrollWidth, element.clientWidth]);
  expect(widths[0]).toBe(widths[1]);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("status")).toHaveText("Saved.");
  expect(await panel.evaluate((element) => element.scrollWidth === element.clientWidth)).toBe(true);
  // Closed, the dialog gives the overlay back to the page.
  await dialog.locator("[data-close]").click();
  await expect(page.locator("html > [data-qa-overlay]")).toHaveCount(1);

  // A page that records the reader's choice on its root shows that one.
  await page.evaluate(() => (document.documentElement.dataset.scheme = "dark"));
  await page.getByRole("button", { name: "New comment" }).click();
  await page.getByRole("button", { name: "No element" }).click();
  await page.getByRole("textbox", { name: "Comment" }).fill("Dark on purpose.");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("status")).toHaveText("Saved.");

  const comments = readFileSync(join(dir, "round-1", "comments.ndjson"), "utf8").trim().split("\n").map((line) => JSON.parse(line) as Comment);
  const inDialog = comments.find((comment) => comment.text.startsWith("Line 0"))!;
  expect(inDialog.context.element!.selector).toBe("#an-element-whose-id-is-long-enough-to-run-past-the-panel-edge-if-nothing-wrapped-it");
  expect(inDialog.context.scheme).toMatchObject({ shown: "light", prefers: "dark" });
  expect(comments.find((comment) => comment.text === "Dark on purpose.")!.context.scheme).toMatchObject({ shown: "dark" });
});
