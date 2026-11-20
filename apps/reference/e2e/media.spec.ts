import type { Page } from "@playwright/test";
import { outlineRow, showInsert, showOutline } from "./editor";
import { expect, test } from "./fixtures";

const panel = (page: Page) => page.getByRole("complementary", { name: "Properties" });

test("MEDIA-1, MEDIA-2 and FIELD-1: an image from the library or from a URL, and a color from the tokens or of its own, saved and published", async ({ page, request }, testInfo) => {
  test.setTimeout(90_000);
  const path = `/media-${testInfo.project.name}-${testInfo.repeatEachIndex}`;
  await page.goto("/admin");
  await page.getByRole("button", { name: "New page" }).click();
  const dialog = page.getByRole("dialog", { name: "New page" });
  await dialog.getByLabel("Type", { exact: true }).selectOption("landingPage");
  await dialog.getByLabel("Title", { exact: true }).fill("Media");
  await dialog.getByLabel("Address", { exact: true }).fill(path);
  await dialog.getByRole("button", { name: "Create page" }).click();
  await expect(page).toHaveURL(/\/admin\/pages\/[\w-]{8,}(\?|$)/);
  await expect.poll(() => page.frames().some((candidate) => candidate.url().includes("/admin/preview"))).toBe(true);
  const frame = () => page.frames().find((candidate) => candidate.url().includes("/admin/preview"))!;
  const origin = new URL(page.url()).origin;

  // From a URL: shown as it is, with its known size, lazily, and no resized copies.
  await (await showInsert(page)).getByRole("button", { name: "Add Figure", exact: true }).click();
  const image = panel(page);
  await image.getByRole("radiogroup", { name: "Image source" }).getByRole("radio", { name: "From a URL" }).click();
  await image.getByLabel("Address", { exact: true }).fill(`${origin}/demo/mug.svg`);
  await image.getByLabel("Width", { exact: true }).fill("120");
  await image.getByLabel("Height", { exact: true }).fill("90");
  await image.getByLabel("Alt text", { exact: true }).fill("A mug from elsewhere");
  await expect(image.locator("img.cms-image-preview")).toHaveAttribute("src", `${origin}/demo/mug.svg`);
  const remote = frame().locator("main figure img").first();
  await expect(remote).toHaveAttribute("src", `${origin}/demo/mug.svg`);
  await expect(remote).toHaveAttribute("alt", "A mug from elsewhere");
  await expect(remote).not.toHaveAttribute("srcset", /./);

  // A color: a token first; a color of its own is said to be outside the design system, and snaps back to a token.
  const rule = panel(page).getByLabel("Rule color", { exact: true });
  await rule.selectOption("color.brand");
  await expect(frame().locator("main figure").first()).toHaveCSS("border-inline-start-color", "rgb(31, 78, 95)");
  await rule.selectOption({ label: "A color of its own…" });
  await panel(page).getByLabel("CSS color", { exact: true }).fill("#205060");
  await expect(panel(page).getByRole("note")).toContainText("Not in the design system.");
  await expect(frame().locator("main figure").first()).toHaveCSS("border-inline-start-color", "rgb(32, 80, 96)");
  await panel(page).getByRole("note").getByRole("button", { name: "Snap to brand" }).click();
  await expect(rule).toHaveValue("color.brand");

  // From the library: resized copies, as any library image.
  await (await showInsert(page)).getByRole("button", { name: "Add Figure", exact: true }).click();
  const second = panel(page);
  await second.getByRole("group", { name: "Image from the library" }).getByRole("button", { name: /Choose/ }).click();
  const choosing = page.getByRole("dialog", { name: "Choose an asset" });
  await choosing.getByRole("searchbox", { name: "Search assets" }).fill("harbor");
  await choosing.getByRole("button", { name: /^Choose harbor\.jpg/ }).click();
  await expect(choosing).toBeHidden();
  await expect(second.getByRole("group", { name: "Image from the library" })).toContainText("harbor.jpg");
  // The preview asks the server what the new asset is, which takes a while when every app's tests run at once.
  await expect(frame().locator("main figure img").nth(1)).toHaveAttribute("srcset", /\?w=320/, { timeout: 30_000 });

  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.locator(".cms-publication")).toHaveText("Published");
  await page.goto(path);
  const published = page.locator("main figure img");
  await expect(published.nth(0)).toHaveAttribute("src", `${origin}/demo/mug.svg`);
  await expect(published.nth(0)).toHaveAttribute("loading", "lazy");
  await expect(published.nth(0)).toHaveAttribute("width", "120");
  await expect(published.nth(0)).toHaveAttribute("height", "90");
  await expect(published.nth(0)).not.toHaveAttribute("srcset", /./);
  await expect(published.nth(1)).toHaveAttribute("srcset", /\?w=320/);
  expect(await (await request.get(path)).text()).toContain("var(--color-brand)");
  void outlineRow;
  void showOutline;
});
