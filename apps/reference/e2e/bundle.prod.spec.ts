import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Page } from "@playwright/test";
import { builtDir, expect, test } from "@cms/e2e";
import { components, pages } from "./pages";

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

async function load(page: Page, path: string) {
  const requests: { type: string; path: string; origin: string }[] = [];
  page.on("request", (request) => requests.push({ type: request.resourceType(), path: new URL(request.url()).pathname, origin: new URL(request.url()).origin }));
  await page.goto(path, { waitUntil: "networkidle" });
  for (const button of await page.getByRole("button").all()) if (await button.isVisible()) await button.click();
  await page.waitForLoadState("networkidle");
  return requests;
}

for (const { path, name, interactive } of pages) {
  test(`RENDER-3 ${name}: only the interactive components on the page are loaded`, { tag: "@site" }, async ({ page }) => {
    const scripts = (await load(page, path)).filter((request) => request.type === "script").map((request) => request.path);
    const loaded = components.filter((component) => scripts.includes(chunkOf(component) ?? ""));
    expect(loaded.sort()).toEqual([...interactive].sort());
    if (interactive.length === 0) expect(scripts).toEqual([]);

    // Nothing else either: no editor, no preview, no shared chunk beyond what these import.
    const allowed = withImports(clientEntry);
    for (const component of interactive) withImports(`src/components/${component}.tsx`, allowed);
    expect(scripts.filter((script) => !allowed.has(script))).toEqual([]);
    expect(scripts.filter((script) => script.startsWith("/_admin/"))).toEqual([]);
  });

  test(`RENDER-7 ${name}: content needs no client-side data fetching`, { tag: "@site" }, async ({ page }) => {
    const requests = await load(page, path);
    expect(requests.filter((request) => ["fetch", "xhr", "eventsource", "websocket"].includes(request.type))).toEqual([]);
    expect(requests.filter((request) => request.path.startsWith("/_server") || request.path.startsWith("/admin/api/"))).toEqual([]);
    // QUAL-2: nothing is requested from anywhere but the site itself. No pixels, no analytics, no fonts from a CDN.
    expect([...new Set(requests.map((request) => request.origin))]).toEqual([new URL(page.url()).origin]);
  });
}

const main = (html: string) => /<main>([\s\S]*)<\/main>/.exec(html)?.[1] ?? "";

for (const { path, name } of pages) {
  test(`RENDER-5 ${name}: published HTML matches its snapshot`, { tag: "@site" }, async ({ request }) => {
    const content = main(await (await request.get(path)).text());
    // The only comments are Solid's hydration markers. Where they fall depends on whether a lazy component
    // had already loaded when the page was rendered, so the snapshot is taken without them.
    const comments = [...content.matchAll(/<!--(.*?)-->/g)].map((match) => match[1]);
    expect(comments.filter((comment) => !["$", "/", "!$"].includes(comment ?? ""))).toEqual([]);
    expect(content.replace(/<!--.*?-->/g, "")).toMatchSnapshot(`${name}.html`);
  });
}

test("PLAT-8: the client entry holds the interactive components' loaders and nothing else from the config", { tag: "@site" }, () => {
  const files = [...withImports(clientEntry)];
  const code = files.map((file) => readFileSync(fileURLToPath(new URL(`../${builtDir()}/client${file}`, import.meta.url)), "utf8")).join("\n");
  // It does hold what it is for: a loader per interactive component, by name. Only those components are built for the public client.
  const interactive = ["Accordion", "ProductCarousel", "Tabs", "Newsletter", "Disclosure"];
  for (const name of interactive) expect(code).toContain(name);
  expect(components.filter((component) => chunkOf(component)).sort()).toEqual([...interactive].sort());
  // Content types and page types, token names and values, plugin code, editor settings, and static components.
  const configOnly = ["blogPost", "siteSettings", "productPage", "landingPage", "color.brand", "#1f4e5f", "spacing.4", "seoTitle", "SEO title", "Small phone", "data-theme", "LatestPosts", "ProductList", "ProductCard", "publishedOn"];
  expect(configOnly.filter((text) => code.includes(text))).toEqual([]);
  // Nor the schema builders the config is written with.
  expect(code).not.toMatch(/richText|jsonb|must be a/);
  // What is left is Solid's runtime and a few hundred bytes of entry. The figure guards against the config creeping back in.
  const bytes = files.reduce((sum, file) => sum + readFileSync(fileURLToPath(new URL(`../${builtDir()}/client${file}`, import.meta.url))).byteLength, 0);
  expect(bytes).toBeLessThan(60_000);
});

test("a page with no interactive blocks ships no script at all", { tag: "@site" }, async ({ request }) => {
  const html = await (await request.get("/about")).text();
  expect(html).not.toContain("<script");
});
