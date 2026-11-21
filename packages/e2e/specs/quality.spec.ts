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

/**
 * What the layout draws around the page, under its root (the published page's body, the preview's root): each element
 * other than the page's <main> and scripts, with its text and its box. Below the page, a box's top is measured from the
 * page's bottom: how tall the page is, RENDER-8 checks, and an image may load at a size a fraction of a pixel apart.
 */
function layoutOf(root: Element) {
  const page = root.querySelector(":scope > main")?.getBoundingClientRect();
  let below = false;
  return [...root.children].flatMap((element) => {
    if (element.localName === "main") below = true;
    if (["main", "script", "style"].includes(element.localName) || element.hasAttribute("data-cms-overlay")) return [];
    const box = element.getBoundingClientRect();
    const top = below && page ? box.y - page.bottom : box.y;
    return [{ tag: element.localName, class: element.getAttribute("class"), text: (element as HTMLElement).innerText, box: [box.x, top, box.width, box.height] }];
  });
}

type LayoutPart = ReturnType<typeof layoutOf>[number];
/** How two layouts differ: in their parts, their text, or by more than a pixel in a box. */
const differences = (seen: LayoutPart[], expected: LayoutPart[]) =>
  expected.length !== seen.length
    ? [`${seen.length} parts, not ${expected.length}`]
    : expected.flatMap((part, index) => {
        const other = seen[index]!;
        const name = `${part.tag}.${part.class ?? ""}`;
        if (other.tag !== part.tag || other.class !== part.class) return [`${other.tag}.${other.class ?? ""} where ${name} is`];
        if (other.text !== part.text) return [`${name} says ${JSON.stringify(other.text)}, not ${JSON.stringify(part.text)}`];
        return part.box.some((value, at) => Math.abs(value - other.box[at]!) > 1) ? [`${name} is at ${other.box.join(", ")}, not ${part.box.join(", ")}`] : [];
      });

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

    test(`PREVIEW-1 ${type}, ${scheme}: the preview draws the layout around the page, header and footer as the published page has them, at desktop and mobile widths`, async ({ page, browser }) => {
      test.setTimeout(60_000);
      for (const size of [
        { width: 1440, height: 900 },
        { width: 390, height: 844 },
      ]) {
        const visitor = await browser.newContext({ colorScheme: scheme, viewport: size });
        const live = await visitor.newPage();
        await live.goto(path, { waitUntil: "networkidle" });
        // In quirks mode a page is laid out differently from the preview, which is in standards mode.
        expect(await live.evaluate(() => document.compatMode)).toBe("CSS1Compat");
        await live.evaluate(() => document.fonts.ready.then(() => undefined));
        const published = {
          layout: await live.locator("body").evaluate(layoutOf),
          header: await live.locator("body > header").evaluate(canonical),
          footer: await live.locator("body > footer").evaluate(canonical),
          css: await live.evaluate(() => document.getElementById("cms-layout-styles")?.textContent ?? ""),
        };
        await visitor.close();
        expect(published.layout.map((part) => part.tag)).toEqual(expect.arrayContaining(["header", "footer"]));

        // The preview frame at the same size: its own width and height, whatever it is drawn at.
        const frame = await openEditor(page, `${id}?w=${size.width}&h=${size.height}&scheme=${scheme}`);
        await expect.poll(() => frame.evaluate(() => matchMedia("(prefers-color-scheme: dark)").matches)).toBe(scheme === "dark");
        await frame.evaluate(() => document.fonts.ready.then(() => undefined));
        await expect.poll(async () => differences(await frame.locator("#cms-root").evaluate(layoutOf), published.layout), { message: `the layout at ${size.width}px` }).toEqual([]);
        expect(await frame.locator("#cms-root > header").evaluate(canonical)).toBe(published.header);
        expect(await frame.locator("#cms-root > footer").evaluate(canonical)).toBe(published.footer);
        expect(await frame.evaluate(() => document.getElementById("cms-layout-styles")?.textContent ?? "")).toBe(published.css);
      }
    });
  }
}
