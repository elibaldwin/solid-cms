import { expect, test } from "bun:test";
import { tailwindTheme, tailwindThemeCss } from "@cms/core";
import { compile } from "tailwindcss";
import config from "../cms.config";

// STYLE-3 (TEST-4): the adapter's themes, compiled by Tailwind itself. A utility made from a token reads the token's
// custom property, the one the CMS emits, so code and the editor's styles share one design system.
const utilities = ["bg-brand", "text-text", "p-4", "rounded-md", "md:p-2"];

test("STYLE-3: Tailwind 4 compiles the CSS theme, and its utilities read the tokens' custom properties", async () => {
  const compiler = await compile(`${tailwindThemeCss(config)}\n@tailwind utilities;`);
  const css = compiler.build(utilities);
  expect(css).toMatch(/\.bg-brand\s*\{\s*background-color:\s*var\(--color-brand\)/);
  expect(css).toMatch(/\.text-text\s*\{\s*color:\s*var\(--color-text\)/);
  expect(css).toMatch(/\.rounded-md\s*\{\s*border-radius:\s*var\(--radius-md\)/);
  // The theme holds the token values themselves, under the CMS's names.
  expect(css).toContain(`--color-brand: ${config.tokens["color.brand"]}`);
  // A breakpoint token is a Tailwind screen.
  expect(css).toMatch(new RegExp(`@media \\(width >= ${String(config.tokens["breakpoint.md"]).replace(".", "\\.")}\\)`));
});

test("STYLE-3: Tailwind 4 reads the theme object through @config, as a Tailwind 3 config would give it", async () => {
  const compiler = await compile('@config "./tailwind.config.ts";\n@tailwind utilities;', {
    base: import.meta.dir,
    loadModule: async () => ({ path: "tailwind.config.ts", base: import.meta.dir, module: { theme: { extend: tailwindTheme(config) } } }),
  });
  const css = compiler.build(utilities);
  expect(css).toMatch(/\.bg-brand\s*\{\s*background-color:\s*var\(--color-brand\)/);
  expect(css).toMatch(/\.p-4\s*\{\s*padding:\s*var\(--spacing-4\)/);
});
