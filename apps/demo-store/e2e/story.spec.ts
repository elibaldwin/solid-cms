import type { Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { outline, outlineRow, showInsert, showOutline } from "../../reference/e2e/editor";
import { expect, test } from "../../reference/e2e/fixtures";

// DEMO-STORE-5: a merchandiser builds a campaign page from starter blocks and store components, picks products from
// the commerce platform, styles it with the store's tokens and publishes it; the page loads only its islands' code.
const panel = (page: Page) => page.getByRole("complementary", { name: "Properties" });

test("DEMO-STORE-5: a campaign page from starter blocks and store components, with products picked from the platform", async ({ page, request }, testInfo) => {
  test.setTimeout(90_000);
  await page.goto("/admin");
  await page.getByRole("button", { name: "New page" }).click();
  const dialog = page.getByRole("dialog", { name: "New page" });
  await dialog.getByLabel("Type", { exact: true }).selectOption("landing");
  await dialog.getByLabel("Title", { exact: true }).fill("Winter bothy weekend");
  await dialog.getByLabel("Address", { exact: true }).fill("/campaigns/winter-bothy");
  await dialog.getByRole("button", { name: "Create page" }).click();
  await expect(page).toHaveURL(/\/admin\/pages\/[\w-]{8,}(\?|$)/);
  const frame = () => page.frames().find((candidate) => candidate.url().includes("/admin/preview"))!;
  // The preview frame is attached a moment after the editor opens.
  await expect.poll(() => page.frames().some((candidate) => candidate.url().includes("/admin/preview"))).toBe(true);

  // Starter blocks: a heading and a line of text.
  const insert = async (name: string) => {
    const palette = await showInsert(page);
    await palette.getByRole("button", { name: `Add ${name}`, exact: true }).click();
  };
  await insert("Heading");
  await panel(page).getByLabel("Text", { exact: true }).fill("A weekend in the bothy");
  await insert("Text");
  await panel(page).getByLabel("Text", { exact: true }).fill("Everything for two nights in a stone hut with no electricity and a very good view.");
  await expect(frame().getByRole("heading", { name: "A weekend in the bothy" })).toBeVisible();

  // A store component whose product is picked from the commerce platform's catalog, with its price and stock.
  await insert("Product spotlight");
  const picker = panel(page).getByRole("group", { name: "Product" });
  await picker.getByRole("button", { name: "Choose from the catalog…" }).click();
  await picker.getByRole("searchbox", { name: "Search the catalog" }).fill("lantern");
  const option = picker.getByRole("option").first();
  // The search answers after the default list: wait for its results, not whatever was listed first.
  await expect(option).toContainText(/lantern/i);
  await expect(option).toContainText("$");
  const chosen = (await option.locator("span").first().textContent()) ?? "";
  await option.click();
  await expect(picker).toContainText(chosen);
  // The preview asks the server, and the server the commerce platform, what the product is.
  // Two calls deep, which takes a while when every app's tests run at once.
  await expect(frame().locator(".fern-spotlight h3")).toHaveText(chosen, { timeout: 30_000 });
  await expect(frame().locator(".fern-spotlight .fern-card-price")).toContainText("$");
  // And a grid of products the store's CMS describes.
  await insert("Product grid");
  const products = panel(page).getByRole("group", { name: "Products" });
  await products.getByRole("button", { name: "Add…" }).click();
  await products.getByRole("searchbox").fill("Larchfold 2 tent");
  await products.getByRole("option", { name: /Larchfold 2 tent/ }).first().click();
  await expect(frame().locator(".fern-card-title")).toHaveText(["Larchfold 2 tent"]);

  // Styled with the store's tokens: the heading in clay.
  await showOutline(page);
  await outlineRow(page, "Heading").click();
  await page.getByRole("tab", { name: "Style" }).click();
  const styles = page.getByRole("region", { name: "Styles" });
  await styles.getByLabel("Breakpoint", { exact: true }).selectOption("");
  await styles.getByRole("region", { name: /^Typography/ }).getByRole("combobox", { name: "Color" }).click();
  await page.getByRole("listbox", { name: "Color" }).getByRole("option", { name: /^clay/ }).click();
  await expect(frame().getByRole("heading", { name: "A weekend in the bothy" })).toHaveCSS("color", "rgb(168, 78, 42)");
  await expect(outline(page).getByRole("treeitem")).toHaveCount(4);

  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.locator(".cms-publication")).toHaveText("Published");

  // The published page: what was composed, with today's price, and the script of the one island it has, the basket.
  const scripts: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "script") scripts.push(new URL(request.url()).pathname);
  });
  await page.goto("/campaigns/winter-bothy", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "A weekend in the bothy" })).toHaveCSS("color", "rgb(168, 78, 42)");
  await expect(page.locator(".fern-spotlight h3")).toHaveText(chosen);
  await expect(page.locator(".fern-card-title")).toHaveText(["Larchfold 2 tent"]);
  expect((await request.get("/campaigns/winter-bothy")).headers()["cache-tag"]).toContain("external:commerce:");
  if (testInfo.project.name === "story-prod") {
    const manifest = JSON.parse(readFileSync(fileURLToPath(new URL("../dist/client/.vite/manifest.json", import.meta.url)), "utf8")) as Record<string, { file: string }>;
    const chunk = (name: string) => `/${manifest[`src/components/${name}.tsx`]!.file}`;
    expect(scripts).toContain(chunk("CartDrawer"));
    for (const other of ["ProductGallery", "VariantPicker", "AddToCart", "Checkout", "OrderConfirmation"]) expect(scripts).not.toContain(chunk(other));
  }
});
