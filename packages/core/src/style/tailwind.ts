import type { CmsConfig } from "../schema/config";
import { tokenVar } from "./styles";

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

/** The same tokens as a Tailwind 4 `@theme` block. The custom property names are the ones the CMS emits. */
export function tailwindThemeCss(config: Pick<CmsConfig, "tokens">): string {
  const vars = Object.entries(config.tokens)
    .filter(([name]) => (name.split(".")[0] ?? "") in themeKeys)
    .map(([name, value]) => `  ${tokenVar(name)}: ${value};`);
  return `@theme {\n${vars.join("\n")}\n}\n`;
}
