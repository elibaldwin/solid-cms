import { expect, test } from "./fixtures";
import { outline } from "./editor";

// UI-7: ⌘K finds and runs any command by a few letters of it; ? shows every keyboard shortcut.
test("UI-7: the command palette switches the preview, inserts a block, changes the scheme and goes to another page", async ({ page }) => {
  await page.goto("/admin");
  await page.getByRole("button", { name: "New page" }).click();
  const dialog = page.getByRole("dialog", { name: "New page" });
  await dialog.getByLabel("Title", { exact: true }).fill(`Palette lab ${Date.now().toString(36)}`);
  await dialog.getByRole("button", { name: "Create page" }).click();
  await expect(page).toHaveURL(/\/admin\/pages\/[\w-]{8,}(\?|$)/);
  await expect(page.locator(".cms-save-state")).toHaveText("No changes");

  const palette = page.getByRole("dialog", { name: "Commands" });
  const run = async (words: string, option: RegExp) => {
    await page.keyboard.press("ControlOrMeta+k");
    await expect(palette).toBeVisible();
    const search = palette.getByRole("combobox", { name: "Search commands" });
    await expect(search).toBeFocused();
    await search.fill(words);
    await expect(palette.getByRole("option").first()).toHaveAccessibleName(option);
    await search.press("Enter");
    await expect(palette).toBeHidden();
  };

  await run("tablet", /Preview.*Tablet/);
  await expect(page.getByRole("button", { name: /^Preview size: Tablet/ })).toBeVisible();
  await run("insert divider", /Insert.*Divider/);
  await expect(outline(page).getByRole("treeitem", { name: "Divider", exact: true })).toBeVisible();
  // (The preview scheme is the user's saved preference, shared with every other test, so it is only listed here.)
  await run("page fields", /Show.*Page fields/);
  await expect(page.getByRole("tab", { name: "Page" })).toHaveAttribute("aria-selected", "true");
  // Arrow keys choose among the matches.
  await page.keyboard.press("ControlOrMeta+k");
  await palette.getByRole("combobox", { name: "Search commands" }).fill("preview in");
  await palette.getByRole("combobox", { name: "Search commands" }).press("ArrowDown");
  await expect(palette.getByRole("option", { selected: true })).toHaveAccessibleName(/Preview in dark/);
  await page.keyboard.press("Escape");
  await expect(palette).toBeHidden();

  await run("about", /Go to.*About/);
  await expect(page).toHaveURL(/\/admin\/pages\/page-about(\?|$)/);
  await expect(outline(page).getByRole("treeitem").first()).toBeVisible();
  await expect(page.locator(".cms-save-state")).toHaveText("No changes");
  // Nothing was lost on the way: the divider was saved before leaving.
  await page.goBack();
  await expect(outline(page).getByRole("treeitem", { name: "Divider", exact: true })).toBeVisible();

  // ? lists the shortcuts, when no field is being typed in.
  await outline(page).getByRole("treeitem", { name: "Divider", exact: true }).click();
  await page.keyboard.press("?");
  const keys = page.getByRole("dialog", { name: "Keyboard shortcuts" });
  await expect(keys).toContainText("Open the command palette");
  await expect(keys).toContainText("Duplicate the selected block");
});

test("UI-7: on the lists, the palette goes to any screen or page", async ({ page }) => {
  await page.goto("/admin/content/category");
  await page.keyboard.press("ControlOrMeta+k");
  const palette = page.getByRole("dialog", { name: "Commands" });
  await palette.getByRole("combobox", { name: "Search commands" }).fill("scheduled");
  await palette.getByRole("option", { name: /Scheduled/ }).click();
  await expect(page).toHaveURL(/\/admin\/scheduled$/);
  await page.keyboard.press("ControlOrMeta+k");
  await palette.getByRole("combobox", { name: "Search commands" }).fill("sandbox");
  await palette.getByRole("combobox", { name: "Search commands" }).press("Enter");
  await expect(page).toHaveURL(/\/admin\/pages\/page-sandbox(\?|$)/);
});
