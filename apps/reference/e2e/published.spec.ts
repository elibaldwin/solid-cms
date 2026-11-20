import { expect, test } from "@cms/e2e";
import { pages } from "./pages";

test("STYLE-2 to 4: block styles reach the page as static CSS, with token values behind custom properties", { tag: "@site" }, async ({ page }) => {
  await page.goto("/");
  const css = (await page.locator("#cms-styles").textContent()) ?? "";
  expect(css).toContain("--color-surface:#f3f0e8");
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

for (const { path, name, interactive } of pages) {
  test(`RENDER-5 ${name}: no editor markup, and hydration keys only inside islands`, { tag: "@site" }, async ({ page }) => {
    await page.goto(path);
    const annotated = await page.locator("*").evaluateAll((nodes) =>
      nodes.filter((node) => node.hasAttribute("contenteditable") || [...node.attributes].some((attribute) => attribute.name.startsWith("data-cms"))).length,
    );
    expect(annotated).toBe(0);

    // The page's own list of islands, and that of any other tree the layout renders (the footer fragment).
    const islandIds = await page.evaluate(() =>
      [...document.querySelectorAll('script[id^="cms-islands"]')].flatMap((script) => (JSON.parse(script.textContent || "[]") as { id: string }[]).map((island) => island.id)),
    );
    const keyOwners = await page.locator("[_hk]").evaluateAll((nodes) => nodes.map((node) => node.getAttribute("_hk")?.split(":")[0]));
    expect([...new Set(keyOwners)].sort()).toEqual([...islandIds].sort());
    expect(islandIds.length > 0).toBe(interactive.length > 0);
  });
}
