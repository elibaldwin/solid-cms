import type { Page } from "@playwright/test";
import { outlineRow, showInsert } from "../../reference/e2e/editor";
import { expect, test } from "../../reference/e2e/fixtures";

// REVIEW-5: the app docs/GETTING-STARTED.md builds, doing what its last step says.
const panel = (page: Page) => page.getByRole("complementary", { name: "Properties" });

test("REVIEW-5: the getting-started app serves its page, and an editor changes it, with the guide's plugin, and publishes", async ({ page, request }) => {
  const first = await (await request.get("/")).text();
  expect(first).toContain("<h1>Hello</h1>");
  expect(first).toContain("This page lives in Postgres.");

  await page.goto("/admin");
  await page.getByRole("link", { name: /Hello/ }).first().click();
  await expect(outlineRow(page, "Text")).toBeVisible();
  const frame = page.frames().find((candidate) => candidate.url().includes("/admin/preview"))!;

  // Change the text, and add a heading above it.
  await outlineRow(page, "Text").click();
  await panel(page).getByLabel("Text", { exact: true }).fill("Changed in the editor.");
  await expect(frame.getByText("Changed in the editor.")).toBeVisible();
  await (await showInsert(page)).getByRole("button", { name: "Add Heading", exact: true }).click();
  await panel(page).getByLabel("Text", { exact: true }).fill("Welcome aboard");

  // The guide's plugin: a panel built from @cms/ui, and an action that edits the page like any other edit.
  await page.getByRole("tab", { name: "Page" }).click();
  const reading = panel(page).getByRole("region", { name: "Reading time" });
  await expect(reading).toContainText("1 min read");
  await expect(reading).toContainText("6 words");
  await expect(page.getByRole("button", { name: "Title from heading" })).toBeVisible();
  // Its action is in the toolbar, and in the command palette.
  await page.keyboard.press("ControlOrMeta+k");
  const palette = page.getByRole("dialog", { name: "Commands" });
  await palette.getByRole("combobox", { name: "Search commands" }).fill("title from");
  await expect(palette.getByRole("option").first()).toHaveAccessibleName(/Title from heading/);
  await palette.getByRole("combobox", { name: "Search commands" }).press("Enter");
  await expect(panel(page).getByLabel("Title", { exact: true })).toHaveValue("Welcome aboard");

  // The page was published before too: wait for this publish to finish.
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("No changes");
  await expect(page.locator(".cms-publication")).toHaveText("Published");
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Welcome aboard");
  await expect(page.getByRole("heading", { level: 2 })).toHaveText("Welcome aboard");
  await expect(page.getByText("Changed in the editor.")).toBeVisible();
});
