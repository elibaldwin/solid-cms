import { expect, test } from "bun:test";
import { Glob } from "bun";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { contrastOn, themeProperties } from "./theme";

const repo = join(import.meta.dir, "..", "..", "..");
/** The editor's side of the repository: the editor, the packaged plugins, and every app's plugins. */
const EDITOR_SIDE = ["packages/editor/src", "packages/seo/src", ...new Glob("apps/*/src/plugins").scanSync({ cwd: repo, onlyFiles: false })];
async function editorSide(pattern: string) {
  const files: { path: string; css: string }[] = [];
  for (const name of EDITOR_SIDE) {
    for await (const path of new Glob(pattern).scan(join(repo, name))) {
      if (!/\.test\.tsx?$/.test(path)) files.push({ path: `${name}/${path}`, css: (await Bun.file(join(repo, name, path)).text()).replace(/\/\*[\s\S]*?\*\//g, "") });
    }
  }
  return files;
}

const read = async (pattern: string) => {
  const files: { path: string; css: string }[] = [];
  for await (const path of new Glob(pattern).scan(import.meta.dir)) {
    files.push({ path, css: (await Bun.file(join(import.meta.dir, path)).text()).replace(/\/\*[\s\S]*?\*\//g, "") });
  }
  return files;
};

test("UI-1 and UI-4: component styles, and the editor's own, are built only from tokens: no literal colors, lengths or durations", async () => {
  // The editor's own styles, and those of every plugin in the repository: packaged, and each app's own (TEST-4).
  const editorFiles = await editorSide("**/*.css");
  const files = [...(await read("**/*.css")).filter((file) => !file.path.endsWith("tokens.css")), ...editorFiles];
  expect(files.length).toBeGreaterThanOrEqual(5);
  expect(editorFiles.length).toBeGreaterThanOrEqual(4);
  const literal = /#[0-9a-f]{3,8}\b|\b(?:rgb|rgba|hsl|hsla|oklch|lab|lch)\(|(?<![-\w])(?:black|white)(?![-\w])|(?<![-\w.])\d*\.?\d+(?:px|rem|em|pt|ms|s)\b/gi;
  const found = files.flatMap((file) =>
    file.css
      .split("\n")
      .filter((line) => line.replace(/\b0(?:px|s|ms)\b/g, "").match(literal))
      .map((line) => `${file.path}: ${line.trim()}`),
  );
  expect(found).toEqual([]);
});

test("UI-4 (TEST-4): the editor's and plugins' code sets no literal size either: in its inline styles, or as a spacing constant", async () => {
  expect(EDITOR_SIDE.filter((name) => name.startsWith("apps/")).length).toBeGreaterThanOrEqual(3);
  const files = [...(await editorSide("**/*.tsx")), ...(await read("**/*.tsx")).map((file) => ({ ...file, path: `packages/ui/src/${file.path}` }))];
  const found = files.flatMap((file) =>
    file.css.split("\n").flatMap((line, index) => {
      // A length written in a string or a template (`"12px"`, `"1.5rem"`), other than zero.
      const strings = [...line.matchAll(/["'`]([^"'`]*)["'`]/g)].map((match) => match[1]!).join(" ");
      const literal = /(?<![\w$.{}-])(?!0(?:px|rem|em)\b)\d*\.?\d+(?:px|rem|em|pt)\b/.test(strings);
      // A spacing kept as a number in code, where a token belongs.
      const constant = /\b(?:const|let)\s+[A-Z_]*(?:PADDING|GAP|MARGIN|OFFSET|SPACING)[A-Z_]*\s*=\s*\d/.test(line) || /\b(?:const|let)\s+room\s*=\s*\d/.test(line);
      return literal || constant ? [`${file.path}:${index + 1}: ${line.trim()}`] : [];
    }),
  );
  expect(found).toEqual([]);
});

test("UI-1: every token a component uses is defined, with light and dark values where the themes differ", async () => {
  const [tokens] = await read("styles/tokens.css");
  const defined = new Set([...tokens!.css.matchAll(/(--cms-[\w-]+)\s*:/g)].map((match) => match[1]));
  const sources = [...(await read("**/*.css")), ...(await read("**/*.{ts,tsx}"))].filter((file) => !file.path.endsWith(".test.ts"));
  // Set on an element at run time, not design tokens.
  const dynamic = new Set(["--cms-slider-fill", "--cms-slider-track", "--cms-tree-level", "--cms-color-hue", "--cms-color-solid", "--cms-cap", "--cms-col-w"]);
  // A name ending in a dash is the gallery building token names in a loop.
  const used = new Set(sources.flatMap((file) => [...file.css.matchAll(/var\((--cms-[\w-]+)/g)].map((match) => match[1]!)).filter((name) => !name.endsWith("-")));
  expect([...used].filter((name) => !defined.has(name) && !dynamic.has(name)).sort()).toEqual([]);

  const dark = tokens!.css.slice(tokens!.css.indexOf('[data-cms-theme="dark"]'));
  for (const name of ["--cms-bg", "--cms-surface", "--cms-text", "--cms-text-muted", "--cms-border", "--cms-accent-text", "--cms-danger", "--cms-shadow-md"]) {
    expect(dark).toContain(`${name}:`);
  }
});

test("UI-2: a host theme becomes token overrides per scheme, with a readable color on the accent", () => {
  expect(contrastOn("#2f5fe0")).toBe("#ffffff");
  expect(contrastOn("#ffd84d")).toBe("#111317");
  expect(themeProperties({ accent: "#ffd84d" }, "light")).toEqual({ "--cms-accent": "#ffd84d", "--cms-accent-contrast": "#111317" });
  const both = { accent: { light: "#0f766e", dark: "#2dd4bf" }, tokens: { "--cms-radius-md": "2px" } } as const;
  expect(themeProperties(both, "light")).toEqual({ "--cms-accent": "#0f766e", "--cms-accent-contrast": "#ffffff", "--cms-radius-md": "2px" });
  expect(themeProperties(both, "dark")["--cms-accent"]).toBe("#2dd4bf");
  expect(themeProperties(undefined, "dark")).toEqual({});
});

test("BRAND-2: a host's outline color is the preview's, with a readable color on it, and without one the outline follows the accent", () => {
  expect(themeProperties({ accent: "#E1197A", outline: "#2f5fe0" }, "light")).toEqual({ "--cms-accent": "#E1197A", "--cms-accent-contrast": "#ffffff", "--cms-outline": "#2f5fe0", "--cms-outline-contrast": "#ffffff" });
  expect(themeProperties({ outline: { light: "#ffd84d", dark: "#2f5fe0" } }, "light")).toEqual({ "--cms-outline": "#ffd84d", "--cms-outline-contrast": "#111317" });
  expect(themeProperties({ accent: "#E1197A" }, "dark")).not.toHaveProperty("--cms-outline");
  expect(readFileSync(new URL("./styles/tokens.css", import.meta.url), "utf8")).toContain("--cms-outline: var(--cms-accent);");
});
