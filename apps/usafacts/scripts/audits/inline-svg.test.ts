import { expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { inlineSvgProblems } from "./inline-svg";

test("ICON-3: a path or another shape drawn inline in a component fails the check, outside the allowed list", async () => {
  const app = await mkdtemp(join(tmpdir(), "inline-svg-"));
  try {
    await mkdir(join(app, "src/components/cards"), { recursive: true });
    await writeFile(join(app, "src/components/cards/Tide.tsx"), 'export const Tide = () => (\n  <svg viewBox="0 0 16 16">\n    <path d="M2 8h12" />\n  </svg>\n);\n');
    await writeFile(join(app, "src/components/cards/Moon.tsx"), 'export const Moon = () => <svg><circle r="4" /></svg>;\n');
    await writeFile(join(app, "src/components/cards/Buoy.tsx"), 'export const Buoy = () => <Icon name="dot" />;\n');
    expect(await inlineSvgProblems(app, [])).toEqual(["src/components/cards/Moon.tsx:1: <circle>", "src/components/cards/Tide.tsx:3: <path>"]);
    expect(await inlineSvgProblems(app, [{ file: "src/components/cards/Moon.tsx", element: "circle", why: "a moon" }])).toEqual(["src/components/cards/Tide.tsx:3: <path>"]);
  } finally {
    await rm(app, { recursive: true, force: true });
  }
});

test("ICON-3: the app's components draw no icon inline", async () => {
  expect(await inlineSvgProblems(resolve(import.meta.dir, "../.."))).toEqual([]);
});
