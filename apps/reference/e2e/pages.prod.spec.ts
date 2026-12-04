import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Frame, Page } from "@playwright/test";
import { builtDir, canonical, expect, openEditor, test } from "@cms/e2e";
import { components, pages } from "./pages";

// Each seeded page, loaded once per scheme on the production build, with every check on that load (GATE-4). The
// sandbox is the editor specs' own page to change, so it isn't read here (TEST-7).

const manifest = JSON.parse(
  readFileSync(fileURLToPath(new URL(`../${builtDir()}/client/.vite/manifest.json`, import.meta.url)), "utf8"),
) as Record<string, { file: string; imports?: string[]; isEntry?: boolean }>;
/** The published site's client entry, which the host's Vite preset names (ONE-2). */
const clientEntry = Object.keys(manifest).find((key) => manifest[key]!.isEntry)!;

/** A manifest entry's file plus everything it imports statically. */
function withImports(key: string, into = new Set<string>()): Set<string> {
  const entry = manifest[key];
  if (!entry || into.has(`/${entry.file}`)) return into;
  into.add(`/${entry.file}`);
  for (const imported of entry.imports ?? []) withImports(imported, into);
  return into;
}

/** A component's chunk in the public client build. Static components have none: nothing on the client imports them. */
function chunkOf(component: string) {
  const entry = manifest[`src/components/${component}.tsx`];
  return entry ? `/${entry.file}` : undefined;
}

/** Every element's colors under a root, in document order: what a color scheme changes. */
function colors(root: Element): string[] {
  // The islands' data script is in production's markup only, and has no colors to speak of.
  return [root, ...root.querySelectorAll("*:not(script)")].map((element) => {
    const style = getComputedStyle(element);
    return [element.localName, style.color, style.backgroundColor, style.borderTopColor].join(" ");
  });
}

// No color-scheme emulation: under it Chromium ignores `color-scheme` on the preview's frame (DECISIONS 0043).
test.use({ colorScheme: null });

const main = (html: string) => /<main>([\s\S]*)<\/main>/.exec(html)?.[1] ?? "";

/** The page's own styles (none when its blocks have no styles), and the site's stylesheet it links (CSSFILE-3). */
const styles = async (target: Page | Frame) => ({
  css: (await target.locator("#cms-styles").count()) ? await target.locator("#cms-styles").textContent() : "",
  sheet: await target.locator('link[rel="stylesheet"][href^="/_cms/"]').getAttribute("href"),
});

async function published(page: Page) {
  return { dom: await page.locator("main").evaluate(canonical), colors: await page.locator("main").evaluate(colors), ...(await styles(page)) };
}

for (const { path, id, name, interactive } of pages) {
  test(`RENDER-3, RENDER-5, RENDER-6, RENDER-7, RENDER-8, EDIT-1, VIEW-8 and CSSFILE-3 ${name}: clean, only its islands and no editor markup, nothing fetched, the same HTML as recorded, and the editor's preview the same in light and dark, its stylesheet the same file`, async ({ page, browser, request }) => {
    const requests: { type: string; path: string; origin: string }[] = [];
    page.on("request", (request) => requests.push({ type: request.resourceType(), path: new URL(request.url()).pathname, origin: new URL(request.url()).origin }));
    await page.goto(path, { waitUntil: "networkidle" });
    // RENDER-6: the fixture fails the test on any console error.
    await expect(page.locator("main")).not.toBeEmpty();

    // RENDER-5: no editor markup, and hydration keys only inside islands, the layout's included.
    const annotated = await page.locator("*").evaluateAll((nodes) =>
      nodes.filter((node) => node.hasAttribute("contenteditable") || [...node.attributes].some((attribute) => attribute.name.startsWith("data-cms"))).length,
    );
    expect.soft(annotated, "elements with editor markup").toBe(0);
    const islandIds = await page.evaluate(() =>
      [...document.querySelectorAll('script[id^="cms-islands"]')].flatMap((script) => (JSON.parse(script.textContent || "[]") as { id: string }[]).map((island) => island.id)),
    );
    const keyOwners = await page.locator("[_hk]").evaluateAll((nodes) => nodes.map((node) => node.getAttribute("_hk")?.split(":")[0]));
    expect.soft([...new Set(keyOwners)].sort(), "what owns hydration keys").toEqual([...islandIds].sort());
    expect.soft(islandIds.length > 0, "islands on the page").toBe(interactive.length > 0);

    const light = await published(page);
    expect.soft(light.dom.length).toBeGreaterThan(50);

    // RENDER-5: the published HTML is as recorded. The only comments are Solid's hydration markers. Where they fall
    // depends on whether a lazy component had already loaded when the page was rendered, so it's taken without them.
    const content = main(await (await request.get(path)).text());
    const comments = [...content.matchAll(/<!--(.*?)-->/g)].map((match) => match[1]);
    expect.soft(comments.filter((comment) => !["$", "/", "!$"].includes(comment ?? "")), "comments other than hydration markers").toEqual([]);
    expect.soft(content.replace(/<!--.*?-->/g, "")).toMatchSnapshot(`${name}.html`);

    // RENDER-3 and RENDER-7, with every visible button pressed: only the page's islands load, and no data is fetched.
    for (const button of await page.getByRole("button").all()) if (await button.isVisible()) await button.click();
    await page.waitForLoadState("networkidle");
    const scripts = requests.filter((request) => request.type === "script").map((request) => request.path);
    expect.soft(components.filter((component) => scripts.includes(chunkOf(component) ?? "")).sort(), "the components loaded").toEqual([...interactive].sort());
    if (interactive.length === 0) expect.soft(scripts, "scripts on a page without islands").toEqual([]);
    const allowed = withImports(clientEntry);
    for (const component of interactive) withImports(`src/components/${component}.tsx`, allowed);
    expect.soft(scripts.filter((script) => !allowed.has(script)), "scripts other than its islands").toEqual([]);
    expect.soft(requests.filter((request) => ["fetch", "xhr", "eventsource", "websocket"].includes(request.type)), "client-side fetches").toEqual([]);
    expect.soft(requests.filter((request) => request.path.startsWith("/_server") || request.path.startsWith("/admin/api/")), "server calls").toEqual([]);
    // QUAL-2: nothing is requested from anywhere but the site itself. No pixels, no analytics, no fonts from a CDN.
    expect.soft([...new Set(requests.map((request) => request.origin))], "origins").toEqual([new URL(page.url()).origin]);

    // RENDER-8 and VIEW-8: the editor's preview is the published page, in light and, under a dark system setting, in dark.
    const visitor = await browser.newContext({ colorScheme: "dark" });
    const live = await visitor.newPage();
    await live.goto(path, { waitUntil: "networkidle" });
    const dark = await published(live);
    await visitor.close();
    if (dark.css?.includes("--color-")) expect.soft(dark.colors, "dark differs from light").not.toEqual(light.colors);
    for (const [scheme, production] of [["light", light], ["dark", dark]] as const) {
      const frame = await openEditor(page, `${id}?scheme=${scheme}`);
      await expect.poll(() => frame.evaluate(() => matchMedia("(prefers-color-scheme: dark)").matches)).toBe(scheme === "dark");
      await expect.poll(() => frame.locator("main").evaluate(canonical), { message: `the preview's DOM in ${scheme}` }).toBe(production.dom);
      const previewStyles = await styles(frame);
      expect.soft(previewStyles.css, `the preview's styles in ${scheme}`).toBe(production.css);
      expect.soft(previewStyles.sheet, `the preview's stylesheet in ${scheme}`).toBe(production.sheet);
      expect.soft(await frame.locator("main").evaluate(colors), `the preview's colors in ${scheme}`).toEqual(production.colors);
    }
  });
}
