import type { Page } from "@playwright/test";
import { outline, outlineRow, showInsert, showOutline } from "./editor";
import { expect, test } from "./fixtures";

const panel = (page: Page) => page.getByRole("complementary", { name: "Properties" });

// FRAG-4's COULD: a fragment offers one of a block's styles as a parameter, and each place picks a token for it.
test("FRAG-4: a style offered as a parameter is set per place from the site's tokens, in the preview and on the published page", async ({ page }, testInfo) => {
  const stamp = `${testInfo.project.name}-${Date.now().toString(36)}`;
  await page.goto("/admin");
  await page.getByRole("button", { name: "New page" }).click();
  const dialog = page.getByRole("dialog", { name: "New page" });
  await dialog.getByLabel("Type", { exact: true }).selectOption("landingPage");
  await dialog.getByLabel("Title", { exact: true }).fill(`Style parameters ${stamp}`);
  await dialog.getByLabel("Address", { exact: true }).fill(`/style-parameters-${stamp}`);
  await dialog.getByRole("button", { name: "Create page" }).click();
  await expect(page).toHaveURL(/\/admin\/pages\/[\w-]{8,}(\?|$)/);
  const frame = () => page.frames().find((candidate) => candidate.url().includes("/admin/preview"))!;
  await expect.poll(() => page.frames().some((candidate) => candidate.url().includes("/admin/preview"))).toBe(true);

  // A section, made into a fragment.
  await (await showInsert(page)).getByRole("button", { name: "Add Section", exact: true }).click();
  await panel(page).getByLabel("Heading", { exact: true }).fill("Offer of the week");
  await showOutline(page);
  await outlineRow(page, "Section").click({ button: "right" });
  await page.getByRole("menuitem", { name: "Create fragment…" }).click();
  const naming = page.getByRole("dialog", { name: "Create fragment" });
  await naming.getByLabel("Name").fill(`Offer ${stamp}`);
  await naming.getByRole("button", { name: "Create fragment" }).click();
  await expect(outlineRow(page, `Offer ${stamp} Fragment`)).toBeVisible();

  // Editing the fragment in place, its background is offered.
  await panel(page).getByRole("button", { name: "Edit fragment" }).click();
  await page.getByRole("tab", { name: "Fragment", exact: true }).click();
  const offer = panel(page).getByRole("group", { name: "Offer a style" });
  await offer.getByLabel("Style", { exact: true }).selectOption("background-color");
  await offer.getByRole("button", { name: "Offer this style" }).click();
  await expect(panel(page).getByRole("region", { name: "Parameters" })).toContainText("Section › Background color");
  await page.getByRole("button", { name: "Back to the page" }).click();

  // The place sets it to one of the site's color tokens; the preview shows it.
  await outlineRow(page, `Offer ${stamp} Fragment`).click();
  const parameters = panel(page).getByRole("group", { name: "Parameters" });
  // The site's own color input, from its swatch plugin, is what a color token is chosen with.
  await parameters.getByRole("radiogroup", { name: "Background color" }).getByRole("radio", { name: "color.surface" }).click();
  await expect(frame().locator("main section").first()).toHaveCSS("background-color", "rgb(243, 240, 232)");

  await expect(page.getByRole("status")).toHaveText("Draft saved", { timeout: 10_000 });
  const editorUrl = page.url();

  // Published, fragment first, the page carries the value in its own CSS, under this place's class.
  await panel(page).getByRole("button", { name: "Open by itself" }).click();
  await expect(page).toHaveURL(/\/admin\/fragments\//);
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.locator(".cms-publication")).toHaveText("Published");
  await page.goto(editorUrl);
  await expect(outline(page).getByRole("treeitem").first()).toBeVisible();
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.locator(".cms-publication")).toHaveText("Published");
  await page.goto(`/style-parameters-${stamp}`);
  await expect(page.locator("main section").first()).toHaveCSS("background-color", "rgb(243, 240, 232)");
  expect(await page.locator("#cms-styles").textContent()).toMatch(/\.c-\w+__\w+\{[^}]*background-color:var\(--color-surface\)/);
});
