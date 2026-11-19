import type { TokenGroup } from "@cms/core";

/** The site's design tokens. The CMS, its style editor and the Tailwind theme all read this one object. */
export const tokens = {
  color: {
    brand: { $value: "#1f4e5f" },
    text: { $value: "#111827" },
    muted: { $value: "#6b7280" },
    surface: { $value: "#f3f0e8" },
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
