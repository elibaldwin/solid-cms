import { expect, test } from "@cms/e2e";

// NAV-3 and NAV-4: the editor's first frame, as the server sends it, before any of its script has run.
const head = (html: string) => html.slice(0, html.indexOf("<body"));

test("NAV-3 and NAV-4: the editor's shell comes with its theme, its styles and its frame before any script runs", { tag: "@smoke" }, async ({ page, browser }) => {
  for (const [path, frame] of [
    ["/admin", "cms-nav"],
    ["/admin/content/product", "cms-nav"],
    ["/admin/pages/page-about", "cms-topbar"],
  ] as const) {
    const html = await (await page.request.get(path)).text();
    // The theme is put on the document by the head, ahead of the body: the remembered one, or the system's.
    expect(head(html), path).toContain('setAttribute("data-cms-theme"');
    // The styles are there before the body: linked in the production build, inline in development.
    expect(/<style>[^<]*--cms-|<link rel="stylesheet"/.test(head(html)), path).toBe(true);
    // The frame is drawn: the navigation, or the page editor's top bar.
    expect(html.slice(html.indexOf("<body")), path).toContain(`class="${frame}"`);
  }
  expect(await (await page.request.get("/admin")).text()).toMatch(/class="cms-nav-link" href="\/admin" aria-current="page"[^>]*>.*?All pages(<\/span>)?<\/a>/s);

  // Without any script, the frame is on screen in the editor's colors, not the browser's own white page.
  const cookies = await page.context().cookies();
  const scriptless = await browser.newContext({ javaScriptEnabled: false });
  await scriptless.addCookies(cookies);
  const still = await scriptless.newPage();
  await still.goto("/admin");
  await expect(still.getByRole("navigation", { name: "Content" }).getByRole("link", { name: "All pages" })).toBeVisible();
  const background = await still.locator(".cms-sidebar").evaluate((element) => getComputedStyle(element).backgroundColor);
  expect(background).not.toBe("rgba(0, 0, 0, 0)");
  await scriptless.close();

  // The sign-in screen applies the theme the same way.
  expect(head(await (await page.request.get("/admin/login")).text())).toContain('setAttribute("data-cms-theme"');
});

test("NAV-3: a dark editor theme is on the document before the editor's script runs", async ({ page }) => {
  await page.goto("/admin");
  await page.evaluate(() => localStorage.setItem("cms-theme", "dark"));
  // What the document has when its body first appears, before any module script has run.
  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      if (!document.body) return;
      (window as unknown as { firstTheme: string | null }).firstTheme = document.documentElement.getAttribute("data-cms-theme");
      observer.disconnect();
    }).observe(document, { childList: true, subtree: true });
  });
  await page.reload();
  expect(await page.evaluate(() => (window as unknown as { firstTheme: string | null }).firstTheme)).toBe("dark");
  await page.evaluate(() => localStorage.setItem("cms-theme", "light"));
});
