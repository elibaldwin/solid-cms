import { readdir, readFile } from "node:fs/promises";
import { join, relative, resolve } from "node:path";

// ICON-3: the app's components draw icons from the set (src/icons), never as inline SVG of their own. Run by
// `bun run check` whatever changed, and by the app's tests.
//   bun apps/usafacts/scripts/audits/inline-svg.ts

/** What may stay inline, each with why: a drawing that isn't an icon. By file, and the one element it may use. */
export const ALLOWED: readonly { file: string; element: string; why: string }[] = [
  { file: "src/blocks/headers/homepage-animated-headline-rotation/AnimatedHeadlineRotation.tsx", element: "circle", why: "the ring around the pause button counts down to the next headline: its stroke is animated, so it isn't an icon" },
  { file: "src/blocks/cards/fancy-card/FancyCard.tsx", element: "path", why: "the card's wave is a drawing in its variant's color that grows and settles on hover, as live's wave image does, not an icon" },
];

const SHAPE = /<(path|circle|rect|ellipse|line|polyline|polygon)\b/g;

/** Each inline SVG shape in the components outside the icons folder, as "file:line: <element>"; an empty list passes. */
export async function inlineSvgProblems(app: string, allowed = ALLOWED): Promise<string[]> {
  const root = join(app, "src");
  const problems: string[] = [];
  for (const entry of await readdir(root, { recursive: true })) {
    if (!/\.(tsx|jsx|ts|js)$/.test(entry) || entry.startsWith("icons/") || entry.endsWith(".test.ts")) continue;
    const path = join(root, entry);
    const file = relative(app, path).replaceAll("\\", "/");
    const lines = (await readFile(path, "utf8")).split("\n");
    lines.forEach((line, index) => {
      for (const match of line.matchAll(SHAPE)) {
        if (allowed.some((each) => each.file === file && each.element === match[1])) continue;
        problems.push(`${file}:${index + 1}: <${match[1]}>`);
      }
    });
  }
  return problems.sort();
}

if (import.meta.main) {
  const problems = await inlineSvgProblems(resolve(import.meta.dir, "../.."));
  for (const problem of problems) console.error(`Inline SVG in a component, where the icon set should draw it (src/icons/Icon.tsx): ${problem}`);
  process.exit(problems.length > 0 ? 1 : 0);
}
