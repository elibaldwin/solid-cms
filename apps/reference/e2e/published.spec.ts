import { expect, test } from "@cms/e2e";

test("STYLE-2 to 4: block styles reach the page as static CSS, with token values behind custom properties", { tag: "@prod" }, async ({ page, request }) => {
  await page.goto("/");
  const css = (await page.locator("#cms-styles").textContent()) ?? "";
  // The tokens are the same on every page, so they are in the site's stylesheet (CSSFILE-1).
  const sheet = await page.locator('link[rel="stylesheet"][href^="/_cms/"]').getAttribute("href");
  expect(await (await request.get(sheet!)).text()).toContain("--color-surface:#f3f0e8");
  expect(css).toMatch(/\.c-\w+\{padding:var\(--spacing-6\);border-radius:var\(--radius-md\);background-color:var\(--color-surface\)\}/);
  expect(css).toMatch(/@media \(min-width:768px\)\{\.c-\w+\{padding:var\(--spacing-8\)\}\}/);

  const hero = page.locator("main > header");
  await expect(hero).toHaveClass(/^c-\w+$/);
  await expect(hero).toHaveCSS("background-color", "rgb(243, 240, 232)");
  await expect(hero).toHaveCSS("padding-top", "32px");
  await page.setViewportSize({ width: 500, height: 800 });
  await expect(hero).toHaveCSS("padding-top", "24px");

  // An interactive block gets its class through the island's serialized props.
  const accordion = page.getByRole("button", { name: "Is it fast?" }).locator("xpath=../..");
  await expect(accordion).toHaveCSS("max-width", "640px");
  await page.getByRole("button", { name: "Is it fast?" }).click();
  await expect(accordion).toHaveClass(/^c-\w+$/);
});
