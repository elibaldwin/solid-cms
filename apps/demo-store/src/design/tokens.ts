import type { TokenGroup } from "@cms/core";

/**
 * Fernhill Supply's design tokens: pine and clay on oatmeal, soft corners, type with a little grit (Bricolage
 * Grotesque) over a plain, friendly text face (Figtree). Every color has a dark value; the site follows the system.
 */
export const tokens = {
  color: {
    ink: { $value: { light: "#211f1b", dark: "#efe9dd" } },
    oat: { $value: { light: "#f6f1e7", dark: "#16140f" } },
    card: { $value: { light: "#fffdf8", dark: "#201d17" } },
    line: { $value: { light: "#e3dacb", dark: "#3a352c" } },
    muted: { $value: { light: "#6a6356", dark: "#ada493" } },
    pine: { $value: { light: "#24503c", dark: "#8fcfa9" } },
    "on-pine": { $value: { light: "#f6f1e7", dark: "#10241a" } },
    clay: { $value: { light: "#a84e2a", dark: "#f0a07c" } },
    moss: { $value: { light: "#dfe8d6", dark: "#233228" } },
    sold: { $value: { light: "#8a2d2d", dark: "#f29d9d" } },
    "on-photo": { $value: "#fffdf8" },
  },
  font: {
    display: { $value: "\"Bricolage Grotesque\", system-ui, sans-serif" },
    text: { $value: "Figtree, system-ui, sans-serif" },
  },
  text: {
    xs: { $value: "0.78rem" },
    sm: { $value: "0.9rem" },
    base: { $value: "1rem" },
    lg: { $value: "1.2rem" },
    xl: { $value: "1.55rem" },
    "2xl": { $value: "2.1rem" },
    "3xl": { $value: "3rem" },
  },
  spacing: {
    1: { $value: "0.25rem" },
    2: { $value: "0.5rem" },
    3: { $value: "0.75rem" },
    4: { $value: "1rem" },
    6: { $value: "1.5rem" },
    8: { $value: "2rem" },
    12: { $value: "3rem" },
    16: { $value: "4rem" },
  },
  radius: {
    sm: { $value: "6px" },
    md: { $value: "12px" },
    lg: { $value: "22px" },
    pill: { $value: "999px" },
  },
  shadow: {
    soft: { $value: "0 1px 2px rgb(33 31 27 / 0.06), 0 8px 24px rgb(33 31 27 / 0.08)" },
    lift: { $value: "0 12px 40px rgb(33 31 27 / 0.18)" },
  },
  size: {
    page: { $value: "78rem" },
    text: { $value: "40rem" },
  },
  breakpoint: {
    md: { $value: "720px" },
    lg: { $value: "1080px" },
  },
} satisfies TokenGroup;
