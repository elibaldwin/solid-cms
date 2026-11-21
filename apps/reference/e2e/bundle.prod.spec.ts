import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { builtDir, expect, test } from "@cms/e2e";
import { components } from "./pages";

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

test("PLAT-8: the client entry holds the interactive components' loaders and nothing else from the config", () => {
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

test("a page with no interactive blocks ships no script at all", async ({ request }) => {
  const html = await (await request.get("/about")).text();
  expect(html).not.toContain("<script");
});
