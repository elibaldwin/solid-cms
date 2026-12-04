import AxeBuilder from "@axe-core/playwright";
import type { Browser, BrowserContextOptions, Frame, Page } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { builtDir, type CmsPlaywrightOptions } from "../src/config";
import { CONTROLS, contrastFailures, describeFailure, forceState } from "../src/contrast";
import { canonical, openEditor } from "../src/editor";
import { expect, test } from "../src/fixtures";
import { crampedControls, misalignedLists, touchingRows } from "../src/layout";
import { describeNested, nestedControls } from "../src/nested";

// The page sweep every demo runs on its production build (GATE-4): each page is loaded once per scheme and width,
// and every check runs on that load, each a soft assertion so that every failing check is reported.
const { pages, schemes, minDom = 100, visits = [], islands = [] } = JSON.parse(process.env.CMS_E2E_QUALITY ?? '{"pages":[],"schemes":[]}') as NonNullable<CmsPlaywrightOptions["quality"]>;
const WIDTHS = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];

// The editor's preview is told its scheme by `color-scheme` on its frame. Playwright's emulation of a scheme would
// override that in every frame (DECISIONS 0043), so the editor's page has none; visitors get theirs explicitly.
test.use({ colorScheme: null });

/** Every element's colors under a root, in document order: what a color scheme changes. */
function colors(root: Element): string[] {
  return [root, ...root.querySelectorAll("*:not(script)")].map((element) => {
    const style = getComputedStyle(element);
    return [element.localName, style.color, style.backgroundColor, style.borderTopColor].join(" ");
  });
}

/**
 * What the layout draws around the page, under its root (the published page's body, the preview's root): each element
 * other than the page's <main>, scripts and the hidden end-of-page marker, with its text and its box. Below the page, a box's top is measured from the
 * page's bottom: how tall the page is, RENDER-8 checks, and an image may load at a size a fraction of a pixel apart.
 */
function layoutOf(root: Element) {
  const page = root.querySelector(":scope > main")?.getBoundingClientRect();
  let below = false;
  return [...root.children].flatMap((element) => {
    if (element.localName === "main") below = true;
    if (["main", "script", "style"].includes(element.localName) || element.hasAttribute("data-cms-overlay") || element.id === "cms-end") return [];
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

type Manifest = Record<string, { file: string; imports?: string[]; isEntry?: boolean }>;
/** The production build's client manifest: which chunk each island is, and what the client entry imports. */
function readManifest(): Manifest | undefined {
  const path = join(test.info().config.rootDir, "..", builtDir(), "client/.vite/manifest.json");
  return existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as Manifest) : undefined;
}
function withImports(manifest: Manifest, key: string, into = new Set<string>()): Set<string> {
  const entry = manifest[key];
  if (!entry || into.has(`/${entry.file}`)) return into;
  into.add(`/${entry.file}`);
  for (const imported of entry.imports ?? []) withImports(manifest, imported, into);
  return into;
}

interface Visit {
  page: Page;
  /** The page's HTML as the server sent it, before the browser's parser took apart what it can't nest. */
  html: string;
  requests: { type: string; path: string; origin: string }[];
  problems: string[];
  close(): Promise<void>;
}

/** A visitor's load of a page: what it asked for, and what went wrong in its console. */
async function visit(browser: Browser, path: string, options: BrowserContextOptions): Promise<Visit> {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  const requests: Visit["requests"] = [];
  const problems: string[] = [];
  page.on("request", (request) => requests.push({ type: request.resourceType(), path: new URL(request.url()).pathname, origin: new URL(request.url()).origin }));
  page.on("console", (message) => {
    if (message.type() === "error" || message.type() === "warning") problems.push(`[${message.type()}] ${message.text()}`);
  });
  page.on("pageerror", (error) => problems.push(`[pageerror] ${error.message}`));
  page.on("response", (response) => {
    if (response.status() >= 400 && response.request().resourceType() !== "document") problems.push(`[http ${response.status()}] ${new URL(response.url()).pathname}`);
  });
  const response = await page.goto(path, { waitUntil: "networkidle" });
  const html = (await response?.text()) ?? "";
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  return { page, html, requests, problems, close: () => context.close() };
}

/** The layout checks: rows and stacked controls with gaps, lists that keep their text in line, nothing sideways. */
async function layoutProblems(page: Page): Promise<string[]> {
  const body = page.locator("body");
  const found = [...(await body.evaluate(touchingRows)), ...(await body.evaluate(crampedControls)), ...(await body.evaluate(misalignedLists)).found];
  const sideways = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (sideways > 0) found.push(`the page is ${sideways}px wider than the window`);
  return found;
}

async function previewAt(page: Page, id: string, scheme: string, size: { width: number; height: number }): Promise<Frame> {
  const frame = await openEditor(page, `${id}?w=${size.width}&h=${size.height}&scheme=${scheme}`);
  await expect.poll(() => frame.evaluate(() => matchMedia("(prefers-color-scheme: dark)").matches)).toBe(scheme === "dark");
  await frame.evaluate(() => document.fonts.ready.then(() => undefined));
  return frame;
}

/** One page in one scheme, at each width: every check on one load (the editor's comparison only for a page it opens). */
async function sweep({ browser, editor, path, id, interactive, scheme }: { browser: Browser; editor: Page; path: string; id?: string; interactive?: readonly string[]; scheme: "light" | "dark" }) {
  const published: Record<number, { layout: LayoutPart[]; header: string; footer: string; css: string }> = {};
  let production: { dom: string; colors: string[]; css: string | null } | undefined;
  for (const size of WIDTHS) {
    const at = `${size.width}px`;
    const { page, html, requests, problems, close } = await visit(browser, path, { colorScheme: scheme, viewport: size });
    if (size === WIDTHS[0]) expect.soft(describeNested(nestedControls(html)), "NEST-1: no link or control inside a link or a button, as sent").toEqual([]);
    // Taken first, at the top of the page: the contrast check scrolls to what it measures.
    if (id) {
      published[size.width] = {
        layout: await page.locator("body").evaluate(layoutOf),
        header: await page.locator("body > header").evaluate(canonical),
        footer: await page.locator("body > footer").evaluate(canonical),
        css: await page.evaluate(() => document.getElementById("cms-layout-styles")?.textContent ?? ""),
      };
    }
    expect.soft(await page.evaluate(() => matchMedia("(prefers-color-scheme: dark)").matches), "the visitor's scheme").toBe(scheme === "dark");
    // In quirks mode a page is laid out differently from the preview, which is in standards mode.
    expect.soft(await page.evaluate(() => document.compatMode), "standards mode").toBe("CSS1Compat");
    expect.soft((await contrastFailures(page)).map(describeFailure), `contrast at rest, ${at}`).toEqual([]);
    if (scheme === "light") expect.soft(await layoutProblems(page), `layout, ${at}`).toEqual([]);
    if (size === WIDTHS[0]) {
      for (const states of [["hover"], ["focus", "focus-visible"]]) {
        const forced = await forceState(page, CONTROLS, states);
        expect.soft(forced.count, "controls to force").toBeGreaterThan(0);
        expect.soft((await contrastFailures(page)).map(describeFailure), `contrast when :${states.at(-1)}`).toEqual([]);
        await forced.release();
      }
      if (id) {
        await expect.soft(page.locator("main")).not.toBeEmpty();
        const { violations } = await new AxeBuilder({ page }).analyze();
        const bad = violations.filter((violation) => violation.impact === "serious" || violation.impact === "critical");
        expect.soft(bad.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).slice(0, 3).join(" | ")}`), "accessibility").toEqual([]);
        production = { dom: await page.locator("main").evaluate(canonical), colors: await page.locator("main").evaluate(colors), css: (await page.locator("#cms-styles").count()) ? await page.locator("#cms-styles").textContent() : "" };
        expect.soft(production.dom.length, "the page's DOM").toBeGreaterThan(minDom);
        const manifest = readManifest();
        if (manifest && interactive) {
          const chunkOf = (component: string) => (manifest[`src/components/${component}.tsx`] ? `/${manifest[`src/components/${component}.tsx`]!.file}` : undefined);
          const scripts = requests.filter((request) => request.type === "script").map((request) => request.path);
          expect.soft(islands.filter((island) => scripts.includes(chunkOf(island) ?? "")).sort(), "the islands loaded").toEqual([...interactive].sort());
          const allowed = withImports(manifest, Object.keys(manifest).find((key) => manifest[key]!.isEntry)!);
          for (const island of interactive) withImports(manifest, `src/components/${island}.tsx`, allowed);
          expect.soft(scripts.filter((script) => !allowed.has(script)), "scripts other than its islands").toEqual([]);
          // RENDER-7 and QUAL-2: no data is fetched on the client, and nothing comes from anywhere but the site itself.
          expect.soft(requests.filter((request) => ["fetch", "xhr", "eventsource", "websocket"].includes(request.type)), "client-side fetches").toEqual([]);
          expect.soft([...new Set(requests.map((request) => request.origin))], "origins").toEqual([new URL(page.url()).origin]);
        }
      }
    }
    if (id) expect.soft(problems, `the console, ${at}`).toEqual([]);
    await close();
  }
  if (!id) return;
  for (const size of WIDTHS) {
    const expected = published[size.width]!;
    const frame = await previewAt(editor, id, scheme, size);
    if (size === WIDTHS[0] && production) {
      await expect.poll(() => frame.locator("main").evaluate(canonical), { message: "the preview's DOM" }).toBe(production.dom);
      const nestedInPreview = await frame.locator("#cms-root").evaluate((root) => root.querySelectorAll(":is(a, button) :is(a, button, select, textarea, input:not([type=hidden]), details, embed, label)").length);
      expect.soft(nestedInPreview, "NEST-1: no link or control inside a link or a button in the preview").toBe(0);
      expect.soft(await frame.locator("#cms-styles").textContent(), "the preview's styles").toBe(production.css);
      expect.soft(await frame.locator("main").evaluate(colors), "the preview's colors").toEqual(production.colors);
    }
    await expect.poll(async () => differences(await frame.locator("#cms-root").evaluate(layoutOf), expected.layout), { message: `the layout at ${size.width}px` }).toEqual([]);
    expect.soft(await frame.locator("#cms-root > header").evaluate(canonical), "the preview's header").toBe(expected.header);
    expect.soft(await frame.locator("#cms-root > footer").evaluate(canonical), "the preview's footer").toBe(expected.footer);
    expect.soft(await frame.evaluate(() => document.getElementById("cms-layout-styles")?.textContent ?? ""), "the layout's styles").toBe(expected.css);
  }
}

for (const { type, path, id, interactive } of pages) {
  for (const scheme of schemes) {
    test(`DEMO-4, RENDER-3, RENDER-8, PREVIEW-1, A11Y-1, A11Y-2, SITE-1, SITE-2 and NEST-1 ${type}, ${scheme}: clean and accessible, only its islands, the editor's preview the same, AA contrast at rest, hovered and focused, gaps, aligned lists and nothing sideways, at desktop and phone widths, and no link or control inside a link or a button`, async ({ browser, page }) => {
      test.setTimeout(150_000);
      await sweep({ browser, editor: page, path, id, interactive, scheme });
    });
  }
}

for (const path of visits) {
  for (const scheme of schemes) {
    test(`A11Y-1, A11Y-2, SITE-1, SITE-2 and NEST-1 ${path}, ${scheme}: AA contrast at rest, hovered and focused, gaps, aligned lists and nothing sideways, at desktop and phone widths, and no link or control inside a link or a button`, async ({ browser, page }) => {
      test.setTimeout(150_000);
      await sweep({ browser, editor: page, path, scheme });
    });
  }
}
