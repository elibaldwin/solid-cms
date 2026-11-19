import { expect, test } from "./fixtures";
import { pages } from "./pages";

for (const { path, name, interactive } of pages) {
  test(`RENDER-5 ${name}: no editor markup, and hydration keys only inside islands`, async ({ page }) => {
    await page.goto(path);
    expect(await page.locator("[data-cms], [data-block], [contenteditable]").count()).toBe(0);

    const islandIds = await page.evaluate(() => {
      const data = document.getElementById("cms-islands")?.textContent;
      return data ? (JSON.parse(data) as { id: string }[]).map((island) => island.id) : [];
    });
    const keyOwners = await page.locator("[_hk]").evaluateAll((nodes) => nodes.map((node) => node.getAttribute("_hk")?.split(":")[0]));
    expect([...new Set(keyOwners)].sort()).toEqual([...islandIds].sort());
    expect(islandIds.length > 0).toBe(interactive.length > 0);
  });
}
