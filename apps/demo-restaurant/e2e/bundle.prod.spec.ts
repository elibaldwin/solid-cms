import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { builtDir, expect, test } from "@cms/e2e";
import { islands } from "./pages";

// Which islands each page loads is checked in the page sweep (GATE-4); this is the build itself.
const manifest = JSON.parse(readFileSync(fileURLToPath(new URL(`../${builtDir()}/client/.vite/manifest.json`, import.meta.url)), "utf8")) as Record<string, { file: string }>;
const chunkOf = (component: string) => {
  const entry = manifest[`src/components/${component}.tsx`];
  return entry ? `/${entry.file}` : undefined;
};

test("PLAT-8: only the islands are built for the public client", () => {
  expect(islands.filter((name) => chunkOf(name)).sort()).toEqual([...islands].sort());
  expect(chunkOf("LocationCards")).toBeUndefined();
});
