import type { StyleSection } from "@cms/core";

export const STYLE_SECTION_TITLES: Record<StyleSection, string> = {
  layout: "Layout",
  size: "Size",
  spacing: "Spacing",
  position: "Position",
  typography: "Typography",
  background: "Background",
  border: "Border",
  effects: "Effects",
  visibility: "Visibility",
  custom: "Custom CSS",
};

/** The Style tab's state names, by the state a condition stores. */
export const STYLE_STATE_LABELS: Record<string, string> = { hover: "Hover", "focus-visible": "Focus", focus: "Focus", active: "Active", dark: "Dark" };
