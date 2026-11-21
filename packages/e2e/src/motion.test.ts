import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const repo = join(import.meta.dir, "..", "..", "..");
const read = (path: string) => readFileSync(join(repo, path), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** The blocks of an at-rule whose prelude matches, each as its [start, end) in the text and its inside. */
function blocks(css: string, prelude: RegExp): { start: number; end: number; inside: string }[] {
  const found: { start: number; end: number; inside: string }[] = [];
  for (const match of css.matchAll(new RegExp(prelude.source, "g"))) {
    const open = css.indexOf("{", match.index);
    let depth = 0;
    let at = open;
    for (; at < css.length; at++) {
      if (css[at] === "{") depth++;
      else if (css[at] === "}" && --depth === 0) break;
    }
    found.push({ start: match.index, end: at + 1, inside: css.slice(open + 1, at) });
  }
  return found;
}
const noPreference = /@media \(prefers-reduced-motion: no-preference\)/;
const reduce = /@media \(prefers-reduced-motion: reduce\)/;
/** Declarations under reduced motion that would move something. */
const movement = (inside: string) => [
  ...[...inside.matchAll(/transform:\s*([^;]+);/g)].map((match) => match[1]!.trim()).filter((value) => value !== "none"),
  ...[...inside.matchAll(/animation:\s*([^;]+);/g)].map((match) => match[1]!.trim()).filter((value) => value !== "none"),
  ...(/@keyframes/.test(inside) ? ["@keyframes"] : []),
];

for (const app of ["demo-news", "demo-store", "demo-restaurant"]) {
  test(`NAV-2b: ${app}'s view transitions stay on under reduced motion, every part fades in place, and nothing there moves`, () => {
    const css = read(`apps/${app}/src/design/site.css`);
    const guarded = blocks(css, noPreference);
    const transitions = [...css.matchAll(/@view-transition\s*\{([^}]*)\}/g)];
    // On for everyone: not inside a block only readers who don't mind motion get, and never turned off.
    expect(transitions.some((match) => /navigation:\s*auto/.test(match[1]!) && !guarded.some((block) => match.index >= block.start && match.index < block.end))).toBe(true);
    expect(transitions.some((match) => /navigation:\s*none/.test(match[1]!))).toBe(false);
    const reduced = blocks(css, reduce).map((block) => block.inside).join("\n");
    // A named part whose box differs between the pages would slide and scale in its group: the group doesn't animate.
    expect(reduced).toMatch(/::view-transition-group\(\*\)\s*\{\s*animation:\s*none;\s*\}/);
    expect(movement(reduced)).toEqual([]);
  });
}

test("NAV-2b: the editor's own motion fades under reduced motion: overlays neither grow nor rise, and transitions don't move anything", () => {
  const tokens = read("packages/ui/src/styles/tokens.css");
  const reduced = blocks(tokens, reduce).map((block) => block.inside).join("\n");
  expect(reduced).toMatch(/--cms-motion-scale:\s*1;/);
  expect(reduced).toMatch(/--cms-motion-shift:\s*0px;/);
  const properties = /transition-property:\s*([^;!]+)/.exec(reduced)?.[1] ?? "";
  expect(properties).toContain("opacity");
  expect(properties).not.toMatch(/transform|all/);
  // Durations stay, so fades do: reduced motion isn't no motion.
  expect(reduced).not.toMatch(/--cms-duration(-fast|-slow)?:\s*0/);
  // Each entrance animation moves by those tokens only.
  for (const name of ["overlays.css", "controls.css", "structure.css"]) {
    for (const frames of blocks(read(`packages/ui/src/styles/${name}`), /@keyframes [\w-]+/)) {
      for (const value of [...frames.inside.matchAll(/transform:\s*([^;]+);/g)].map((match) => match[1]!)) {
        expect(value, name).toMatch(/var\(--cms-motion-(scale|shift)\)|rotate\(360deg\)/);
      }
    }
  }
});
