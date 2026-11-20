import type { TokenGroup } from "@cms/core";

/**
 * The site's design tokens. The CMS, its style editor and the Tailwind theme all read this one object.
 * Colors have a value for each color scheme; the site follows the visitor's system setting.
 */
export const tokens = {
  color: {
    brand: { $value: { light: "#1f4e5f", dark: "#8fc7d6" } },
    text: { $value: { light: "#111827", dark: "#f3f4f6" } },
    muted: { $value: { light: "#6b7280", dark: "#9ca3af" } },
    surface: { $value: { light: "#f3f0e8", dark: "#1c1917" } },
  },
  highlight: {
    yellow: { $value: { light: "#fef08a", dark: "#713f12" } },
    mint: { $value: { light: "#bbf7d0", dark: "#14532d" } },
  },
  spacing: {
    2: { $value: "0.5rem" },
    4: { $value: "1rem" },
    6: { $value: "1.5rem" },
    8: { $value: "2rem" },
  },
  text: {
    sm: { $value: "0.875rem" },
    base: { $value: "1rem" },
    lg: { $value: "1.25rem" },
    xl: { $value: "1.75rem" },
  },
  radius: {
    sm: { $value: "4px" },
    md: { $value: "8px" },
  },
  breakpoint: {
    md: { $value: "768px" },
    lg: { $value: "1024px" },
  },
} satisfies TokenGroup;
