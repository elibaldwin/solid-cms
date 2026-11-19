import { expect, test } from "vitest";

const sources = import.meta.glob<string>("./*.tsx", { query: "?raw", import: "default", eager: true });

// What a component may import from the CMS: the helper that marks text as editable in place, and the image
// helper (PLAT-3). Both are plain functions of their props, so a component using them still runs anywhere.
const ALLOWED = ["@cms/solid/edit", "@cms/solid/image"];

test("RENDER-1: component source files import nothing from the CMS but the editing and image helpers", () => {
  expect(Object.keys(sources).length).toBeGreaterThanOrEqual(14);
  const imports = Object.entries(sources).flatMap(([file, source]) =>
    [...source.matchAll(/from\s+["'](@cms\/[^"']+)["']/g)].map((match) => `${file}: ${match[1]}`),
  );
  expect(imports.filter((entry) => !ALLOWED.some((allowed) => entry.endsWith(`: ${allowed}`)))).toEqual([]);
  expect(imports.length).toBeGreaterThan(0);
});
