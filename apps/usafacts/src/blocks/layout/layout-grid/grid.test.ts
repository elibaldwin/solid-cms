import { expect, test } from "bun:test";
import { Glob } from "bun";
import { join } from "node:path";

// GRID-5: one layout grid. Its variables are set in its own stylesheet, and only LayoutGrid writes its wrapper.
const SRC = join(import.meta.dir, "../../..");
const GRID_CSS = /^blocks\/layout\/layout-grid\/layout-grid(\.\d+)?\.css$/;
const LAYOUT_GRID = "blocks/layout/layout-grid/LayoutGrid.tsx";

const files = async (pattern: string) => {
  const out: { path: string; text: string }[] = [];
  for await (const path of new Glob(pattern).scan(SRC)) out.push({ path, text: await Bun.file(join(SRC, path)).text() });
  return out;
};

test("GRID-5: no stylesheet but the grid's sets the grid's variables", async () => {
  const setting = (await files("**/*.css")).filter((each) => !GRID_CSS.test(each.path)).flatMap((each) => [...each.text.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/--uf-grid-[\w-]+\s*:/g)].map((match) => `${each.path}: ${match[0]}`));
  expect(setting).toEqual([]);
});

test("GRID-5: only LayoutGrid writes the grid's wrapper and grid classes", async () => {
  const writing = (await files("**/*.tsx")).filter((each) => each.path !== LAYOUT_GRID).filter((each) => /["'\s]uf-layout(?:-grid)?["'\s]/.test(each.text)).map((each) => each.path);
  expect(writing).toEqual([]);
});
