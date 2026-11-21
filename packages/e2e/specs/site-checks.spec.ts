import type { CmsPlaywrightOptions } from "../src/config";
import { openEditor } from "../src/editor";
import { expect, test } from "../src/fixtures";

// What every demo's header does on the production build (ONE-3): the scheme switch, and the move to another page.
const { pages } = JSON.parse(process.env.CMS_E2E_QUALITY ?? '{"pages":[],"schemes":[]}') as NonNullable<CmsPlaywrightOptions["quality"]>;
/** Where the host keeps a reader's choice of scheme, as a cookie and in localStorage (SITE-4). */
const SCHEME_KEY = "cms-scheme";

// The editor's preview is told its scheme by the editor (DECISIONS 0043); visitors get theirs explicitly.
test.use({ colorScheme: null });

/** What the page's scheme is when its body first appears, before anything in it could be painted. */
const recordFirstScheme = () => {
  new MutationObserver((_, observer) => {
    if (!document.body) return;
    (window as unknown as { firstScheme: string }).firstScheme = getComputedStyle(document.documentElement).colorScheme;
    observer.disconnect();
  }).observe(document, { childList: true, subtree: true });
};

test("SITE-4: the header's switch keeps a reader's scheme in a cookie and localStorage and applies it before the next page paints, while the cached page stays the same for everyone", async ({ browser, request }) => {
  const path = pages[0]!.path;
  const context = await browser.newContext({ colorScheme: "light" });
  await context.addInitScript(recordFirstScheme);
  const page = await context.newPage();
  await page.goto(path, { waitUntil: "networkidle" });
  const scheme = () => page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);
  const background = () => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
  const toggle = page.locator("body > header").getByRole("group", { name: "Color scheme" });
  await expect(toggle.getByRole("button", { name: "Use the system's scheme" })).toHaveAttribute("aria-pressed", "true");
  const light = await background();

  await toggle.getByRole("button", { name: "Dark" }).click();
  await expect.poll(scheme).toBe("dark");
  expect(await background()).not.toBe(light);
  expect((await context.cookies()).find((cookie) => cookie.name === SCHEME_KEY)?.value).toBe("dark");
  expect(await page.evaluate((key) => localStorage.getItem(key), SCHEME_KEY)).toBe("dark");

  const again = await page.reload({ waitUntil: "networkidle" });
  expect(await page.evaluate(() => (window as unknown as { firstScheme: string }).firstScheme)).toBe("dark");
  await expect(toggle.getByRole("button", { name: "Dark" })).toHaveAttribute("aria-pressed", "true");
  // The page came from the cache, and is the page anyone else gets: the scheme is applied in the browser.
  expect(again?.headers()["x-cms-cache"]).toBe("hit");
  expect(await (await request.get(path)).text()).toBe(await again!.text());

  await toggle.getByRole("button", { name: "Light" }).click();
  await expect.poll(scheme).toBe("light");
  await toggle.getByRole("button", { name: "Use the system's scheme" }).click();
  await expect.poll(scheme).toBe("light dark");
  expect((await context.cookies()).find((cookie) => cookie.name === SCHEME_KEY)).toBeUndefined();
  expect(await page.evaluate((key) => localStorage.getItem(key), SCHEME_KEY)).toBeNull();
  await context.close();
});

test("SITE-4: in the editor's preview the editor's scheme wins over the one a reader chose on the site", async ({ page }) => {
  const { path, id } = pages[0]!;
  await page.goto(path, { waitUntil: "networkidle" });
  await page.locator("body > header").getByRole("group", { name: "Color scheme" }).getByRole("button", { name: "Dark" }).click();
  expect(await page.evaluate((key) => localStorage.getItem(key), SCHEME_KEY)).toBe("dark");
  const frame = await openEditor(page, `${id}?scheme=light`);
  await expect.poll(() => frame.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe("light");
  await expect(frame.locator("#cms-root > header").getByRole("group", { name: "Color scheme" })).toBeVisible();
});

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
