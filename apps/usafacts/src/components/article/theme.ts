import { tokenValue } from "../../design/token-value";
import { tokenAliases } from "../../schema/tokens";

const SCALES = new Set(["grey", "orange", "red", "magenta", "purple", "indigo", "blue", "green", "lavender", "olive", "yellow"]);

/**
 * The palette scale a theme color stands for: from one of its tokens as a theme color entry stores them
 * ({ token: "palette.green.500" }, an alias resolved), or from a name ("Green").
 */
export function scaleOf(value: unknown): string | undefined {
  const given = typeof value === "object" && value !== null && "token" in value ? (value as { token?: unknown }).token : value;
  if (typeof given !== "string" || given === "") return undefined;
  const token = tokenAliases[given] ?? given;
  const name = token.startsWith("palette.") ? token.split(".")[1] : token.toLowerCase();
  return name && SCALES.has(name) ? name : undefined;
}

/** A page banner theme as the content stores it ("Green", "BRAND_CONTENT") as the banner's data-theme. */
const THEMES = new Set(["indigo", "green", "purple", "lavender", "blue", "dark-magenta", "brand-content"]);
export const bannerTheme = (value: unknown): string => {
  const theme = typeof value === "string" ? value.toLowerCase().replaceAll("_", "-") : "";
  return THEMES.has(theme) ? theme : "indigo";
};

/** A banner's icon in its theme: its own black lines stay, and what it draws in currentColor takes the theme's icon color. */
export function bannerIconUrl(theme: string, url: string): string {
  const color = tokenValue(`banner.${theme}.icon`)?.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)?.[1];
  return color && /\.svg(?:$|\?)/i.test(url) && !url.includes("?") ? `${url}?color=${color}` : url;
}
