import { expect, test } from "bun:test";
import { Glob } from "bun";
import { join } from "node:path";
import { cssFiles, partialUses } from "./type-use";

// TOK-3: every style in the app is a design token. The tokens live in src/schema/tokens.ts; everything else that
// styles (the .css files under src, and inline styles in its components) names them, as custom properties.

const SRC = join(import.meta.dir, "../../src");

/** Values that aren't design values, allowed anywhere. */
const ALLOWED_LENGTH = new Set(["0", "1px", "-1px", "100%"]);
const COLOR = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i;
const NAMED_COLOR = /\b(?:white|black|red|green|blue|yellow|gray|grey|silver|maroon|purple|fuchsia|lime|olive|navy|teal|aqua|orange|pink|magenta)\b/i;
const LENGTH = /-?(?:\d+\.?\d*|\.\d+)(?:px|rem|em|vw|vh|ch|ex|pt|%)(?![\w-])/gi;
const SPACING = /^(?:margin|padding|gap|row-gap|column-gap|inset|top|right|bottom|left)(?:-|$)|^(?:margin|padding|inset)-(?:block|inline)/;
const FONT_KEYWORDS = new Set(["normal", "italic", "oblique", "bold", "bolder", "lighter", "small-caps", "inherit", "initial", "unset"]);

const withoutVars = (value: string) => value.replace(/var\(--[\w-]+\)/g, "");

/** The design values written out in a stylesheet instead of named by their tokens. */
export function literalIssues(css: string): string[] {
  const issues: string[] = [];
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@font-face\s*\{[^}]*\}/g, "");
  for (const [, prelude] of text.matchAll(/@media([^{]*)\{/g)) {
    if (/\d/.test(prelude!.replace(/--breakpoint-[\w-]+/g, ""))) issues.push(`a breakpoint written out: @media${prelude!.trimEnd()}`);
  }
  for (const [, rawProperty, rawValue] of text.matchAll(/([a-z-]+)\s*:\s*([^;{}]+)/gi)) {
    const property = rawProperty!.toLowerCase();
    const value = withoutVars(rawValue!.trim());
    const say = (what: string) => issues.push(`${what}: ${property}: ${rawValue!.trim()}`);
    if (COLOR.test(value) || (/color|^background$|^border|^outline|^fill$|^stroke$|shadow|^text-decoration/.test(property) && NAMED_COLOR.test(value))) say("a color written out");
    const lengths = (value.match(LENGTH) ?? []).filter((length) => !ALLOWED_LENGTH.has(length));
    if (property === "font-size" && lengths.length > 0) say("a font size written out");
    if (property === "font-family" && value.replace(/\b(?:inherit|initial|unset)\b|,/g, "").trim() !== "") say("a font family written out");
    if (property === "font") {
      const words = value.replace(/\/|\d*\.?\d+(?![\w%])/g, " ").split(/\s+/).filter(Boolean);
      if (lengths.length > 0) say("a font size written out");
      if (words.some((word) => !FONT_KEYWORDS.has(word.toLowerCase()) && !LENGTH.test(word))) say("a font family written out");
    }
    if (SPACING.test(property) && lengths.length > 0) say("a spacing written out");
    if (property.endsWith("radius") && lengths.length > 0) say("a radius written out");
    if (property.endsWith("shadow") && value !== "none" && (lengths.length > 0 || /\d/.test(value))) say("a shadow written out");
  }
  return issues;
}

/** The declarations of a component's inline styles, as CSS. */
function inlineStyles(source: string): string {
  const objects = [...source.matchAll(/style=\{\{([^}]*)\}\}/g)].map(([, body]) => body!.replace(/["'`]?([\w-]+)["'`]?\s*:\s*["'`]?([^,"'`]+)["'`]?,?/g, (_, key: string, value: string) => `${key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}:${value};`));
  const strings = [...source.matchAll(/style="([^"]*)"/g)].map(([, body]) => `${body!.replace(/\$\{[^}]*\}/g, "")};`);
  return `x{${[...objects, ...strings].join("")}}`;
}

async function appStyleIssues(): Promise<string[]> {
  const issues: string[] = [];
  for await (const path of new Glob("**/*.css").scan(SRC)) for (const issue of literalIssues(await Bun.file(join(SRC, path)).text())) issues.push(`src/${path}: ${issue}`);
  for await (const path of new Glob("**/*.{ts,tsx}").scan(SRC)) {
    if (path.endsWith(".test.ts")) continue;
    if (path.startsWith("schema/")) continue;
    for (const issue of literalIssues(inlineStyles(await Bun.file(join(SRC, path)).text()))) issues.push(`src/${path}: ${issue}`);
  }
  return issues;
}

test("TOK-3: every style in the app names a design token", async () => {
  expect(await appStyleIssues()).toEqual([]);
});

test("TOK-3: a written-out color, font size, family, spacing, radius, shadow or breakpoint is found, and what isn't a design value passes", () => {
  expect(
    literalIssues("a{color:#fff;background:rgb(0 0 0);font-size:14px;font-family:Arial,sans-serif;padding:8px;border-radius:4px;box-shadow:0 1px 2px var(--x)}@media (min-width:768px){b{border-color:white}}"),
  ).toHaveLength(9);
  expect(literalIssues("a{font:500 14px/1.5 var(--font-sans)}")).toHaveLength(1);
  expect(literalIssues("a{font:var(--w) var(--s)/var(--lh) Helvetica}")).toHaveLength(1);
  expect(
    literalIssues(
      "@font-face{font-family:\"Aeonik\";src:url(/fonts/a.woff2)}a{color:currentColor;background:transparent;margin:0;padding:1px var(--spacing-M);width:100%;border:1px solid var(--color-x);font:var(--w) var(--s)/1.5 var(--font-sans);box-shadow:none;inset:0}@media (--breakpoint-md){b{gap:var(--spacing-S)}}@media not (--breakpoint-lg) and (prefers-reduced-motion:reduce){c{top:-1px}}",
    ),
  ).toEqual([]);
  expect(literalIssues(inlineStyles('<div style={{ color: "#fff", padding: "var(--spacing-M)" }} /><p style="margin:12px" />'))).toHaveLength(2);
});

test("MATCH-1: a rule that sets a type style's size takes the whole style (its weight, line height, spacing, case), unless it sets the property itself", async () => {
  expect(partialUses(".a { font-size: var(--type-body-md-font-size); line-height: var(--type-body-md-line-height); }").map((use) => use.lacks)).toEqual([["font-weight"]]);
  expect(partialUses(".a { font-size: var(--type-body-md-font-size); font-weight: 700; line-height: 1; }")).toEqual([]);
  const partial: string[] = [];
  for (const path of cssFiles(SRC)) for (const use of partialUses(await Bun.file(path).text())) partial.push(`${path.slice(SRC.length + 1)}: ${use.selector} (${use.style}) lacks ${use.lacks.join(", ")}`);
  expect(partial).toEqual([]);
});
