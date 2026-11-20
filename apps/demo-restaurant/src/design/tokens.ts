import type { TokenGroup } from "@cms/core";

/**
 * Saltgrass Kitchen's design tokens: deep brine green and a coral accent on salt white, a soft old-style serif
 * (Fraunces) over a clean grotesque (Instrument Sans). Every color has a dark value; the site follows the system.
 */
export const tokens = {
  color: {
    ink: { $value: { light: "#1d1c1a", dark: "#ece6dc" } },
    salt: { $value: { light: "#faf7f1", dark: "#101614" } },
    card: { $value: { light: "#ffffff", dark: "#18201e" } },
    sand: { $value: { light: "#efe6d6", dark: "#232b28" } },
    line: { $value: { light: "#ddd3c2", dark: "#34403c" } },
    muted: { $value: { light: "#665f55", dark: "#a99f92" } },
    brine: { $value: { light: "#1d4b4f", dark: "#8cc5c9" } },
    "on-brine": { $value: { light: "#faf7f1", dark: "#0c1d1f" } },
    coral: { $value: { light: "#b0442f", dark: "#f28c74" } },
    kelp: { $value: { light: "#45613f", dark: "#a9c99a" } },
    "on-photo": { $value: "#fffdf8" },
  },
  font: {
    display: { $value: "Fraunces, Georgia, serif" },
    text: { $value: "\"Instrument Sans\", system-ui, sans-serif" },
  },
  text: {
    xs: { $value: "0.78rem" },
    sm: { $value: "0.9rem" },
    base: { $value: "1.05rem" },
    lg: { $value: "1.25rem" },
    xl: { $value: "1.65rem" },
    "2xl": { $value: "2.3rem" },
    "3xl": { $value: "3.4rem" },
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
    24: { $value: "6rem" },
  },
  radius: {
    sm: { $value: "4px" },
    md: { $value: "10px" },
    lg: { $value: "18px" },
    pill: { $value: "999px" },
  },
  shadow: {
    soft: { $value: "0 1px 2px rgb(29 28 26 / 0.06), 0 10px 30px rgb(29 28 26 / 0.08)" },
    lift: { $value: "0 16px 48px rgb(29 28 26 / 0.22)" },
  },
  size: {
    page: { $value: "76rem" },
    text: { $value: "40rem" },
  },
  breakpoint: {
    md: { $value: "720px" },
    lg: { $value: "1080px" },
  },
} satisfies TokenGroup;
