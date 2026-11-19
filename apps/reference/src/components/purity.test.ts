import { expect, test } from "vitest";

const sources = import.meta.glob<string>("./*.tsx", { query: "?raw", import: "default", eager: true });

test("RENDER-1: component source files import nothing from the CMS", () => {
  expect(Object.keys(sources).length).toBeGreaterThanOrEqual(14);
  const offenders = Object.entries(sources)
    .filter(([, source]) => /from\s+["']@cms\//.test(source))
    .map(([file]) => file);
  expect(offenders).toEqual([]);
});
