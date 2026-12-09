import type { CmsPlaywrightOptions } from "../src/config";
import { expect, test } from "../src/fixtures";

// What every demo's header does on the production build (ONE-3): the scheme switch, and the move to another page.
const { pages } = JSON.parse(process.env.CMS_E2E_QUALITY ?? '{"pages":[],"schemes":[]}') as NonNullable<CmsPlaywrightOptions["quality"]>;

// The editor's preview is told its scheme by the editor (DECISIONS 0043); visitors get theirs explicitly.
test.use({ colorScheme: null });


test("SITE-5 and NAV-2b: a link to another page cross-fades to it with the header held in place, and still cross-fades when the reader asks for less motion", async ({ browser }) => {
  const results: Record<string, { transition: boolean; header: string }> = {};
  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    const context = await browser.newContext({ reducedMotion });
    await context.addInitScript(() => {
      addEventListener("pagereveal", (event) => {
        (window as unknown as { revealed: boolean }).revealed = Boolean((event as Event & { viewTransition: unknown }).viewTransition);
      });
    });
    const page = await context.newPage();
    await page.goto(pages[0]!.path, { waitUntil: "networkidle" });
    const link = page.locator("body > header a[href^='/']:not([href='/'])").first();
    await link.click();
    await page.waitForURL((url) => url.pathname !== pages[0]!.path);
    await page.waitForLoadState("networkidle");
    results[reducedMotion] = {
      transition: await page.evaluate(() => (window as unknown as { revealed?: boolean }).revealed ?? false),
      header: await page.locator("body > header").evaluate((header) => getComputedStyle(header).viewTransitionName),
    };
    await context.close();
  }
  // Under reduced motion the parts don't move (NAV-2b's CSS test checks how); the fade is kept.
  expect(results).toEqual({ "no-preference": { transition: true, header: "site-header" }, reduce: { transition: true, header: "site-header" } });
});
