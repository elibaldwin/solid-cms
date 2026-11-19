import type { CmsConfig } from "../schema/config";
import { schemeAttribute, tokenVar } from "./styles";

/** Token group to the Tailwind theme key it feeds. Groups not listed here are left out of the theme. */
const themeKeys: Record<string, string> = {
  color: "colors",
  spacing: "spacing",
  text: "fontSize",
  font: "fontFamily",
  radius: "borderRadius",
  shadow: "boxShadow",
  breakpoint: "screens",
};

/**
 * A Tailwind theme (for `theme.extend`) generated from the token source. Values are references to the
 * token's custom property, so utilities and editor-applied styles resolve to the same thing.
 * Screens are literal widths, because media queries can't read variables.
 */
export function tailwindTheme(config: Pick<CmsConfig, "tokens">): Record<string, Record<string, string>> {
  const theme: Record<string, Record<string, string>> = {};
  for (const [name, value] of Object.entries(config.tokens)) {
    const [group = "", ...rest] = name.split(".");
    const key = themeKeys[group];
    if (!key || rest.length === 0) continue;
    (theme[key] ??= {})[rest.join("-")] = group === "breakpoint" ? String(value) : `var(${tokenVar(name)})`;
  }
  return theme;
}

/**
 * The same tokens as a Tailwind 4 `@theme` block. The custom property names are the ones the CMS emits.
 * Tokens with a dark value get it in a `prefers-color-scheme` block after the theme (and under the host's
 * color-scheme attribute, when one is declared), so a utility like `bg-surface` follows the scheme too.
 */
export function tailwindThemeCss(config: Pick<CmsConfig, "tokens"> & Partial<Pick<CmsConfig, "darkTokens" | "editor">>): string {
  const lines = (values: Readonly<Record<string, string | number>>, indent: string) =>
    Object.entries(values)
      .filter(([name]) => (name.split(".")[0] ?? "") in themeKeys && name.split(".")[0] !== "breakpoint")
      .map(([name, value]) => `${indent}${tokenVar(name)}: ${value};`)
      .join("\n");
  const screens = Object.entries(config.tokens)
    .filter(([name]) => name.startsWith("breakpoint."))
    .map(([name, value]) => `  ${tokenVar(name)}: ${value};`);
  const theme = `@theme {\n${[lines(config.tokens, "  "), ...screens].filter(Boolean).join("\n")}\n}\n`;
  const dark = config.darkTokens ?? {};
  if (!lines(dark, "")) return theme;
  const lightAgain = Object.fromEntries(Object.keys(dark).map((name) => [name, config.tokens[name]!]));
  const attribute = schemeAttribute(config);
  const byAttribute = attribute ? `[${attribute}="light"] {\n${lines(lightAgain, "  ")}\n}\n[${attribute}="dark"] {\n${lines(dark, "  ")}\n}\n` : "";
  return `${theme}@media (prefers-color-scheme: dark) {\n  :root {\n${lines(dark, "    ")}\n  }\n}\n${byAttribute}`;
}
