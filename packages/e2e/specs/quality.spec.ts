import AxeBuilder from "@axe-core/playwright";
import type { CmsPlaywrightOptions } from "../src/config";
import { canonical, openEditor } from "../src/editor";
import { expect, test } from "../src/fixtures";

// The site-quality suite every demo runs (ONE-3), over the pages its Playwright config names.
const { pages, schemes, minDom = 100 } = JSON.parse(process.env.CMS_E2E_QUALITY ?? '{"pages":[],"schemes":[]}') as NonNullable<CmsPlaywrightOptions["quality"]>;

// DEMO-4: every page type, in both color schemes, in development and in the production build.

/** Every element's colors under a root, in document order: what a color scheme changes. */
function colors(root: Element): string[] {
  return [root, ...root.querySelectorAll("*:not(script)")].map((element) => {
    const style = getComputedStyle(element);
    return [element.localName, style.color, style.backgroundColor, style.borderTopColor].join(" ");
  });
}

// The editor's preview is told its scheme by `color-scheme` on its frame. Playwright's emulation of a scheme would
// override that in every frame (DECISIONS 0043), so the editor's page has none; visitors get theirs explicitly.
test.use({ colorScheme: null });

for (const { type, path, id } of pages) {
  for (const scheme of schemes) {
    test(`DEMO-4 ${type}, ${scheme}: renders with a clean console and no serious accessibility problem`, async ({ browser }) => {
      const context = await browser.newContext({ colorScheme: scheme });
      const page = await context.newPage();
      const problems: string[] = [];
      page.on("console", (message) => {
        if (message.type() === "error" || message.type() === "warning") problems.push(`[${message.type()}] ${message.text()}`);
      });
      page.on("pageerror", (error) => problems.push(`[pageerror] ${error.message}`));
      // As the fixture does: a resource that fails is named.
      page.on("response", (response) => {
        if (response.status() >= 400 && response.request().resourceType() !== "document") problems.push(`[http ${response.status()}] ${new URL(response.url()).pathname}`);
      });
      await page.goto(path, { waitUntil: "networkidle" });
      await expect(page.locator("main")).not.toBeEmpty();
      expect(await page.evaluate(() => matchMedia("(prefers-color-scheme: dark)").matches)).toBe(scheme === "dark");
      const { violations } = await new AxeBuilder({ page }).analyze();
      const bad = violations.filter((violation) => violation.impact === "serious" || violation.impact === "critical");
      expect(bad.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).slice(0, 3).join(" | ")}`)).toEqual([]);
      expect(problems, "the browser console must stay clean").toEqual([]);
      await context.close();
    });

    test(`RENDER-8 ${type}, ${scheme}: the editor's preview matches the published page`, async ({ page, browser }) => {
      const visitor = await browser.newContext({ colorScheme: scheme });
      const live = await visitor.newPage();
      await live.goto(path, { waitUntil: "networkidle" });
      const production = { dom: await live.locator("main").evaluate(canonical), colors: await live.locator("main").evaluate(colors), css: await live.locator("#cms-styles").textContent() };
      await visitor.close();
      expect(production.dom.length).toBeGreaterThan(minDom);

      const frame = await openEditor(page, `${id}?scheme=${scheme}`);
      await expect.poll(() => frame.evaluate(() => matchMedia("(prefers-color-scheme: dark)").matches)).toBe(scheme === "dark");
      await expect.poll(() => frame.locator("main").evaluate(canonical)).toBe(production.dom);
      expect(await frame.locator("#cms-styles").textContent()).toBe(production.css);
      expect(await frame.locator("main").evaluate(colors)).toEqual(production.colors);
    });
  }
}
