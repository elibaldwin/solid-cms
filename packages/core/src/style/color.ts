/** sRGB, 0 to 1 per channel, and alpha. */
export interface Rgb {
  r: number;
  g: number;
  b: number;
  a: number;
}

const NAMED: Record<string, string> = {
  black: "#000000", white: "#ffffff", red: "#ff0000", green: "#008000", blue: "#0000ff", yellow: "#ffff00", gray: "#808080", grey: "#808080",
  silver: "#c0c0c0", maroon: "#800000", purple: "#800080", fuchsia: "#ff00ff", lime: "#00ff00", olive: "#808000", navy: "#000080", teal: "#008080", aqua: "#00ffff", orange: "#ffa500",
};

/** Parses the color syntaxes content carries (hex, rgb() and rgba(), and the basic names). Anything else is undefined. */
export function parseColor(value: string): Rgb | undefined {
  const text = value.trim().toLowerCase();
  const hex = (NAMED[text] ?? text).match(/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/);
  if (hex) {
    let digits = hex[1]!;
    if (digits.length <= 4) digits = [...digits].map((digit) => digit + digit).join("");
    const channel = (at: number) => Number.parseInt(digits.slice(at, at + 2), 16) / 255;
    return { r: channel(0), g: channel(2), b: channel(4), a: digits.length === 8 ? channel(6) : 1 };
  }
  const rgb = text.match(/^rgba?\(\s*([\d.]+%?)[\s,]+([\d.]+%?)[\s,]+([\d.]+%?)(?:[\s,/]+([\d.]+%?))?\s*\)$/);
  if (rgb) {
    const part = (raw: string, scale: number) => (raw.endsWith("%") ? Number.parseFloat(raw) / 100 : Number.parseFloat(raw) / scale);
    return { r: part(rgb[1]!, 255), g: part(rgb[2]!, 255), b: part(rgb[3]!, 255), a: rgb[4] ? part(rgb[4], 1) : 1 };
  }
  return undefined;
}

/** A color a declaration may hold, safely: one of the syntaxes CSS knows, with nothing that could end the declaration. */
export const isCssColor = (value: string) =>
  !/[;{}<>"\\]/.test(value) && (parseColor(value) !== undefined || /^(?:hsla?|oklch|oklab|lab|lch|color)\([\w\s.,%/+-]+\)$/i.test(value.trim()) || /^[a-z]+$/i.test(value.trim()));

const linear = (channel: number) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);

/** OKLab: a perceptual space, where distance is close to how different two colors look. */
export function toOklab(color: Rgb): [number, number, number] {
  const r = linear(color.r);
  const g = linear(color.g);
  const b = linear(color.b);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

/** How different two colors look: OKLab distance, about 0.02 for a just-noticeable difference. */
export function colorDistance(a: Rgb, b: Rgb): number {
  const [l1, a1, b1] = toOklab(a);
  const [l2, a2, b2] = toOklab(b);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

/** The token whose value looks closest to a color, among tokens whose values are colors. */
export function nearestColorToken(value: string, tokens: Readonly<Record<string, string | number>>): { token: string; distance: number } | undefined {
  const color = parseColor(value);
  if (!color) return undefined;
  let best: { token: string; distance: number } | undefined;
  for (const [token, raw] of Object.entries(tokens)) {
    const candidate = parseColor(String(raw));
    if (!candidate) continue;
    const distance = colorDistance(color, candidate);
    if (!best || distance < best.distance) best = { token, distance };
  }
  return best;
}

/** How pasted and imported colors are judged (RT-3). A host sets these in its config's `richText`. */
export interface ColorRules {
  /** The site's body text color. Text colors within `residue` of it are paste residue. */
  bodyColor?: string;
  /** Distance under which a color counts as the same as another (OKLab). Default 0.06. */
  residue?: number;
  /** Distance under which a color becomes the nearest token. Default 0.02, a just-noticeable difference. */
  match?: number;
  /**
   * Colors of a retired palette, by hex ("#54555b"), and the token that replaced each (OWN-4). One of these becomes its
   * token before anything else is decided about it, however far the token's own value is from it.
   */
  colorAliases?: Readonly<Record<string, string>>;
}

/** A color as lowercase "#rrggbb", or with alpha "#rrggbbaa" when it isn't opaque. */
export function hexOf(color: Rgb): string {
  const byte = (channel: number) => Math.round(Math.min(1, Math.max(0, channel)) * 255).toString(16).padStart(2, "0");
  return `#${byte(color.r)}${byte(color.g)}${byte(color.b)}${color.a < 1 ? byte(color.a) : ""}`;
}

export type ColorOutcome = { drop: true; reason: string } | { token: string } | { legacy: string };

const KEYWORD_RESIDUE = new Set(["windowtext", "inherit", "initial", "unset", "currentcolor", "auto"]);

/**
 * What becomes of a color found in pasted or imported text: residue is dropped, a token's color becomes the token,
 * anything else stays as a visible legacy value (RT-2, RT-3). The editor's paste and the importer both use this.
 */
export function classifyColor(value: string, kind: "text" | "background", tokens: Readonly<Record<string, string | number>>, rules: ColorRules = {}): ColorOutcome {
  const text = value.trim().toLowerCase();
  if (KEYWORD_RESIDUE.has(text)) return { drop: true, reason: "a keyword" };
  const color = parseColor(text);
  // A retired palette's color is the token that replaced it, if this kind of color can be that token.
  const alias = color ? rules.colorAliases?.[hexOf(color)] : undefined;
  if (alias !== undefined && alias in tokens) return { token: alias };
  const nearest = color ? nearestColorToken(text, tokens) : undefined;
  // A pale palette highlight is close to white: for a background, being a token comes first.
  if (kind === "background" && nearest && nearest.distance < (rules.match ?? 0.02) && color!.a > 0) return { token: nearest.token };
  if (kind === "background" && (text === "transparent" || (color && (color.a === 0 || colorDistance(color, { r: 1, g: 1, b: 1, a: 1 }) < (rules.residue ?? 0.06))))) return { drop: true, reason: "a transparent or white background" };
  if (kind === "text" && color) {
    const body = parseColor(rules.bodyColor ?? "#000000");
    // Pasted text keeps the near-black of wherever it came from: residue, unless it is the body color itself.
    if (body && colorDistance(color, body) < (rules.residue ?? 0.06)) return { drop: true, reason: "the body text color" };
    // So is any dark neutral grey, from black to the body text's own: pasted text keeps the grey of its source.
    const [lightness, a, b] = toOklab(color);
    const bodyLightness = body ? toOklab(body)[0] : 0;
    if (Math.hypot(a, b) < 0.03 && lightness <= bodyLightness + (rules.residue ?? 0.06)) return { drop: true, reason: "a dark neutral grey" };
  }
  if (nearest && nearest.distance < (rules.match ?? 0.02)) return { token: nearest.token };
  return isCssColor(value) ? { legacy: value.trim() } : { drop: true, reason: "not a color" };
}
