import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { components, pages } from "./pages";

const manifest = JSON.parse(
  readFileSync(fileURLToPath(new URL("../dist/client/.vite/manifest.json", import.meta.url)), "utf8"),
) as Record<string, { file: string; imports?: string[] }>;

/** A manifest entry's file plus everything it imports statically. */
function withImports(key: string, into = new Set<string>()): Set<string> {
  const entry = manifest[key];
  if (!entry || into.has(`/${entry.file}`)) return into;
  into.add(`/${entry.file}`);
  for (const imported of entry.imports ?? []) withImports(imported, into);
  return into;
}

function chunkOf(component: string) {
  const entry = manifest[`src/components/${component}.tsx`];
  if (!entry) throw new Error(`No client chunk for ${component}`);
  return `/${entry.file}`;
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
  test(`RENDER-3 ${name}: only the interactive components on the page are loaded`, async ({ page }) => {
    const scripts = (await load(page, path)).filter((request) => request.type === "script").map((request) => request.path);
    const loaded = components.filter((component) => scripts.includes(chunkOf(component)));
    expect(loaded.sort()).toEqual([...interactive].sort());
    if (interactive.length === 0) expect(scripts).toEqual([]);

    // Nothing else either: no editor, no preview, no shared chunk beyond what these import.
    const allowed = withImports("src/entry-client.tsx");
    for (const component of interactive) withImports(`src/components/${component}.tsx`, allowed);
    expect(scripts.filter((script) => !allowed.has(script))).toEqual([]);
    expect(scripts.filter((script) => script.startsWith("/_admin/"))).toEqual([]);
  });

  test(`RENDER-7 ${name}: content needs no client-side data fetching`, async ({ page }) => {
    const requests = await load(page, path);
    expect(requests.filter((request) => ["fetch", "xhr", "eventsource", "websocket"].includes(request.type))).toEqual([]);
    expect(requests.filter((request) => request.path.startsWith("/_server"))).toEqual([]);
    // QUAL-2: nothing is requested from anywhere but the site itself. No pixels, no analytics, no fonts from a CDN.
    expect([...new Set(requests.map((request) => request.origin))]).toEqual([new URL(page.url()).origin]);
  });
}

const main = (html: string) => /<main>([\s\S]*)<\/main>/.exec(html)?.[1] ?? "";

for (const { path, name } of pages) {
  test(`RENDER-5 ${name}: published HTML matches its snapshot`, async ({ request }) => {
    const content = main(await (await request.get(path)).text());
    // The only comments are Solid's hydration markers. Where they fall depends on whether a lazy component
    // had already loaded when the page was rendered, so the snapshot is taken without them.
    const comments = [...content.matchAll(/<!--(.*?)-->/g)].map((match) => match[1]);
    expect(comments.filter((comment) => !["$", "/", "!$"].includes(comment ?? ""))).toEqual([]);
    expect(content.replace(/<!--.*?-->/g, "")).toMatchSnapshot(`${name}.html`);
  });
}

test("a page with no interactive blocks ships no script at all", async ({ request }) => {
  const html = await (await request.get("/about")).text();
  expect(html).not.toContain("<script");
});
