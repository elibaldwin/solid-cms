import { parseColor } from "@cms/core/color";

const hex = (channel: number) => Math.round(channel * 255).toString(16).padStart(2, "0");

/** A color as the palette is looked up by: lowercase hex, so "rgba(205, 224, 255, 1)" and "#CDE0FF" are one color. */
export function colorKey(value: string): string {
  const color = parseColor(value);
  if (!color) return value.trim().toLowerCase();
  return `#${hex(color.r)}${hex(color.g)}${hex(color.b)}${color.a < 1 ? hex(color.a) : ""}`;
}
