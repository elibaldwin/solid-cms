import { expect, test } from "vitest";

const sources = import.meta.glob<string>("./*.tsx", { query: "?raw", import: "default", eager: true });

test("RENDER-1: component source files import nothing from the CMS but the inline-editing helper", () => {
  expect(Object.keys(sources).length).toBeGreaterThanOrEqual(14);
  const imports = Object.entries(sources).flatMap(([file, source]) =>
    [...source.matchAll(/from\s+["'](@cms\/[^"']+)["']/g)].map((match) => `${file}: ${match[1]}`),
  );
  expect(imports.filter((entry) => !entry.endsWith(": @cms/solid/edit"))).toEqual([]);
  expect(imports.length).toBeGreaterThan(0);
});
