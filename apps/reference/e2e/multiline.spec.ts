import { expect, test } from "./fixtures";

// OWN-2: a multi-line text field is a text area, and keeps its line breaks as plain text.
test("OWN-2: a multi-line field is typed over several lines, and saved and read back with its line breaks", async ({ page }) => {
  await page.goto("/admin/content/author/new");
  await page.getByLabel("Name", { exact: true }).fill(`Poet ${Date.now().toString(36)}`);
  const bio = page.getByLabel("Bio", { exact: true });
  await expect(bio).toHaveJSProperty("tagName", "TEXTAREA");
  await bio.click();
  await page.keyboard.type("Writes about lamps.");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Lives by the sea.");
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page).toHaveURL(/\/admin\/content\/author\/[\w-]{8,}$/);
  await page.reload();
  await expect(page.getByLabel("Bio", { exact: true })).toHaveValue("Writes about lamps.\nLives by the sea.");
});
