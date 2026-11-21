import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { builtDir, expect, test } from "@cms/e2e";
import { islands, pages } from "./pages";

const manifest = JSON.parse(readFileSync(fileURLToPath(new URL(`../${builtDir()}/client/.vite/manifest.json`, import.meta.url)), "utf8")) as Record<string, { file: string; imports?: string[]; isEntry?: boolean }>;
/** The published site's client entry, which the host's Vite preset names (ONE-2). */
const clientEntry = Object.keys(manifest).find((key) => manifest[key]!.isEntry)!;

function withImports(key: string, into = new Set<string>()): Set<string> {
  const entry = manifest[key];
  if (!entry || into.has(`/${entry.file}`)) return into;
  into.add(`/${entry.file}`);
  for (const imported of entry.imports ?? []) withImports(imported, into);
  return into;
}
const chunkOf = (component: string) => {
  const entry = manifest[`src/components/${component}.tsx`];
  return entry ? `/${entry.file}` : undefined;
};

for (const { type, path, interactive } of pages) {
  test(`RENDER-3 ${type}: only the islands on the page are loaded, and nothing is fetched`, async ({ page }) => {
    const requests: { type: string; path: string; origin: string }[] = [];
    page.on("request", (request) => requests.push({ type: request.resourceType(), path: new URL(request.url()).pathname, origin: new URL(request.url()).origin }));
    await page.goto(path, { waitUntil: "networkidle" });
    const scripts = requests.filter((request) => request.type === "script").map((request) => request.path);
    expect(islands.filter((name) => scripts.includes(chunkOf(name) ?? "")).sort()).toEqual([...interactive].sort());
    if ((interactive as readonly string[]).length === 0) expect(scripts).toEqual([]);
    const allowed = withImports(clientEntry);
    for (const name of interactive) withImports(`src/components/${name}.tsx`, allowed);
    expect(scripts.filter((script) => !allowed.has(script))).toEqual([]);
    // RENDER-7 and QUAL-2: no data is fetched on the client, and nothing comes from anywhere but the site itself.
    expect(requests.filter((request) => ["fetch", "xhr", "eventsource", "websocket"].includes(request.type))).toEqual([]);
    expect([...new Set(requests.map((request) => request.origin))]).toEqual([new URL(page.url()).origin]);
  });
}

test("PLAT-8: only the islands are built for the public client", () => {
  expect(islands.filter((name) => chunkOf(name)).sort()).toEqual([...islands].sort());
  expect(chunkOf("LeadStory")).toBeUndefined();
});
