import type { TokenGroup } from "@cms/core";

/**
 * The Harbor Ledger's design tokens: newsprint and ink, a harbor blue, and a red kept for what is breaking.
 * Headlines are set in Newsreader, everything around them in Public Sans. Every color has a dark value; the site
 * follows the reader's system setting.
 */
export const tokens = {
  color: {
    ink: { $value: { light: "#16191d", dark: "#ece8df" } },
    paper: { $value: { light: "#fbfaf6", dark: "#121417" } },
    surface: { $value: { light: "#f2eee4", dark: "#1b1f24" } },
    rule: { $value: { light: "#d8d2c3", dark: "#343a42" } },
    muted: { $value: { light: "#575e68", dark: "#a5abb3" } },
    harbor: { $value: { light: "#0d5878", dark: "#7cc4e2" } },
    breaking: { $value: { light: "#a8231b", dark: "#ff8f85" } },
    sand: { $value: { light: "#f3e7c6", dark: "#3b3423" } },
    "on-harbor": { $value: { light: "#ffffff", dark: "#0b1a22" } },
  },
  font: {
    serif: { $value: "Newsreader, Georgia, serif" },
    sans: { $value: "\"Public Sans\", system-ui, sans-serif" },
  },
  text: {
    xs: { $value: "0.75rem" },
    sm: { $value: "0.875rem" },
    base: { $value: "1.0625rem" },
    lg: { $value: "1.25rem" },
    xl: { $value: "1.625rem" },
    "2xl": { $value: "2.125rem" },
    "3xl": { $value: "2.875rem" },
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
    none: { $value: "0" },
    sm: { $value: "2px" },
    md: { $value: "6px" },
  },
  shadow: {
    card: { $value: "0 1px 0 rgb(0 0 0 / 0.06), 0 6px 18px rgb(0 0 0 / 0.06)" },
  },
  size: {
    measure: { $value: "42rem" },
    page: { $value: "76rem" },
  },
  breakpoint: {
    md: { $value: "768px" },
    lg: { $value: "1100px" },
  },
} satisfies TokenGroup;
