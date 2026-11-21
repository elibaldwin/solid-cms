import type { Browser, BrowserContextOptions } from "@playwright/test";
import type { CmsPlaywrightOptions } from "../src/config";
import { CONTROLS, contrastFailures, describeFailure, forceState } from "../src/contrast";
import { openEditor } from "../src/editor";
import { expect, test } from "../src/fixtures";
import { crampedControls, misalignedLists, touchingRows } from "../src/layout";

// The site checks every demo runs on what visitors get (ONE-3): the quality suite's pages and the other published
// pages its specs visit, in each scheme, at a desktop and a phone's width.
const { pages, schemes, visits = [] } = JSON.parse(process.env.CMS_E2E_QUALITY ?? '{"pages":[],"schemes":[]}') as NonNullable<CmsPlaywrightOptions["quality"]>;
const checked = [...pages.map((page) => ({ name: page.type, path: page.path })), ...visits.map((path) => ({ name: path, path }))];
const WIDTHS = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];
/** Where the host keeps a reader's choice of scheme, as a cookie and in localStorage (SITE-4). */
const SCHEME_KEY = "cms-scheme";

// The editor's preview is told its scheme by the editor (DECISIONS 0043); visitors get theirs explicitly.
test.use({ colorScheme: null });

async function visit(browser: Browser, path: string, options: BrowserContextOptions) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  await page.goto(path, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  return { page, close: () => context.close() };
}

for (const { name, path } of checked) {
  test(`A11Y-1 ${name}: its text has WCAG AA contrast in each scheme, text over photos included, at desktop and phone widths`, async ({ browser }) => {
    test.setTimeout(120_000);
    const failures: string[] = [];
    for (const scheme of schemes) {
      for (const viewport of WIDTHS) {
        const { page, close } = await visit(browser, path, { colorScheme: scheme, viewport });
        for (const failure of await contrastFailures(page)) failures.push(`${scheme}, ${viewport.width}px: ${describeFailure(failure)}`);
        await close();
      }
    }
    expect(failures).toEqual([]);
  });

  test(`A11Y-2 ${name}: its links and buttons keep that contrast when hovered and when focused, in each scheme`, async ({ browser }) => {
    test.setTimeout(120_000);
    const failures: string[] = [];
    for (const scheme of schemes) {
      for (const states of [["hover"], ["focus", "focus-visible"]]) {
        const { page, close } = await visit(browser, path, { colorScheme: scheme, viewport: WIDTHS[0] });
        const forced = await forceState(page, CONTROLS, states);
        expect(forced.count).toBeGreaterThan(0);
        for (const failure of await contrastFailures(page)) failures.push(`${scheme}, :${states.at(-1)}: ${describeFailure(failure)}`);
        await forced.release();
        await close();
      }
    }
    expect(failures).toEqual([]);
  });

  test(`SITE-1 and SITE-2 ${name}: lists that mix photos keep their text in line, grid rows and stacked buttons have gaps, and nothing scrolls sideways, at desktop and phone widths`, async ({ browser }) => {
    const problems: string[] = [];
    for (const viewport of WIDTHS) {
      const { page, close } = await visit(browser, path, { colorScheme: "light", viewport });
      const body = page.locator("body");
      const found = [...(await body.evaluate(touchingRows)), ...(await body.evaluate(crampedControls)), ...(await body.evaluate(misalignedLists)).found];
      const sideways = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (sideways > 0) found.push(`the page is ${sideways}px wider than the window`);
      problems.push(...found.map((problem) => `${viewport.width}px: ${problem}`));
      await close();
    }
    expect(problems).toEqual([]);
  });
}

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

test("SITE-5: a link to another page cross-fades to it with the header held in place, and doesn't when the reader asks for less motion", async ({ browser }) => {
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
  expect(results).toEqual({ "no-preference": { transition: true, header: "site-header" }, reduce: { transition: false, header: "none" } });
});
