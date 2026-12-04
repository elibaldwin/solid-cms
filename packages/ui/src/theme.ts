/** A user's choice of editor theme. "system" follows the operating system. */
export type ThemePreference = "light" | "dark" | "system";

type PerScheme<T> = T | { light: T; dark: T };

/**
 * How a host brands the editor, from `cms.config.ts`. Everything is optional.
 * This changes only the editor's own look, never the site in the preview.
 */
export interface EditorTheme {
  /** Shown in the editor's top-left corner and on the sign-in screen. */
  productName?: string;
  /** A URL, or SVG markup, for a small square mark beside the product name. */
  logo?: string;
  /** The accent color, as hex. Give two when the dark theme needs a lighter one. */
  accent?: PerScheme<string>;
  /** The color of text on the accent. Chosen for contrast when left out. */
  accentContrast?: PerScheme<string>;
  /** The color the preview draws over the site in: a block's outline, its label and buttons, a drop's target. The accent when left out. */
  outline?: PerScheme<string>;
  /** Any other @cms/ui token, by its custom property name: `{ "--cms-radius-md": "2px" }`. */
  tokens?: PerScheme<Readonly<Record<`--cms-${string}`, string>>>;
}

const scheme = <T>(value: PerScheme<T> | undefined, theme: "light" | "dark"): T | undefined =>
  value && typeof value === "object" && "light" in value && "dark" in value ? (value as { light: T; dark: T })[theme] : (value as T | undefined);

/** Black or white, whichever reads better on a hex color. */
export function contrastOn(hex: string): string {
  const match = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(hex.trim());
  if (!match) return "#ffffff";
  const full = match[1]!.length === 3 ? [...match[1]!].map((digit) => digit + digit).join("") : match[1]!;
  const [r, g, b] = [0, 2, 4].map((at) => {
    const channel = Number.parseInt(full.slice(at, at + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // The contrast ratio against white is (1.05) / (L + 0.05); against near-black it is (L + 0.05) / 0.055.
  return 1.05 / (luminance + 0.05) >= (luminance + 0.05) / 0.055 ? "#ffffff" : "#111317";
}

/** The custom properties a host theme sets, for one scheme. */
export function themeProperties(theme: EditorTheme | undefined, resolved: "light" | "dark"): Record<string, string> {
  const accent = scheme(theme?.accent, resolved);
  const outline = scheme(theme?.outline, resolved);
  return {
    ...(accent ? { "--cms-accent": accent, "--cms-accent-contrast": scheme(theme?.accentContrast, resolved) ?? contrastOn(accent) } : {}),
    ...(outline ? { "--cms-outline": outline, "--cms-outline-contrast": contrastOn(outline) } : {}),
    ...scheme(theme?.tokens, resolved),
  };
}

export const THEME_ATTRIBUTE = "data-cms-theme";

/**
 * Applies a theme preference and the host's overrides to a document, and keeps following the system
 * setting while the preference is "system". Returns the function that stops following.
 */
export function applyTheme(preference: ThemePreference, theme?: EditorTheme, root: HTMLElement = document.documentElement): () => void {
  const system = window.matchMedia("(prefers-color-scheme: dark)");
  let applied: string[] = [];
  const apply = () => {
    const resolved = preference === "system" ? (system.matches ? "dark" : "light") : preference;
    root.setAttribute(THEME_ATTRIBUTE, resolved);
    for (const name of applied) root.style.removeProperty(name);
    const properties = themeProperties(theme, resolved);
    for (const [name, value] of Object.entries(properties)) root.style.setProperty(name, value);
    applied = Object.keys(properties);
  };
  apply();
  if (preference !== "system") return () => {};
  system.addEventListener("change", apply);
  return () => system.removeEventListener("change", apply);
}
