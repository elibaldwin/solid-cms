import { expect, test } from "bun:test";
import { classifyColor, colorDistance, nearestColorToken, parseColor } from "./color";

const palette = { "palette.magenta.100": "#fde8f3", "palette.purple.600": "#6d28d9", "palette.indigo.500": "#4f46e5", "text.lg": "1.25rem" };
const rules = { bodyColor: "#4e4e4e" };

test("RT-3: paste residue is dropped: keywords, the body text color and colors close to it or to black, and white or clear backgrounds", () => {
  for (const residue of ["windowtext", "inherit", "rgb(78, 78, 78)", "#4d4d4d", "rgb(0, 0, 0)", "rgb(15, 15, 15)", "rgb(29, 28, 29)", "rgb(84, 85, 91)"]) expect(classifyColor(residue, "text", palette, rules)).toMatchObject({ drop: true });
  // A grey lighter than the body text, or a dark color with a hue, is a choice, not residue.
  expect(classifyColor("#9ca3af", "text", palette, rules)).toEqual({ legacy: "#9ca3af" });
  expect(classifyColor("rgb(5, 99, 193)", "text", palette, rules)).toEqual({ legacy: "rgb(5, 99, 193)" });
  for (const background of ["transparent", "#ffffff", "rgb(255, 255, 255)", "rgba(0, 0, 0, 0)"]) expect(classifyColor(background, "background", palette, rules)).toMatchObject({ drop: true });
});

test("RT-3: a palette color, exactly or within a just-noticeable difference, becomes its token; anything else stays as a legacy value", () => {
  expect(classifyColor("#6D28D9", "text", palette, rules)).toEqual({ token: "palette.purple.600" });
  expect(classifyColor("rgb(110, 41, 216)", "text", palette, rules)).toEqual({ token: "palette.purple.600" });
  expect(classifyColor("#fde8f3", "background", palette, rules)).toEqual({ token: "palette.magenta.100" });
  expect(classifyColor("#e11d48", "text", palette, rules)).toEqual({ legacy: "#e11d48" });
  // Something that isn't a color, or could break out of a declaration, never survives.
  expect(classifyColor("red; background: url(x)", "text", palette, rules)).toMatchObject({ drop: true });
});

test("colors are compared in OKLab: a perceptual distance, not RGB", () => {
  expect(parseColor("#abc")).toEqual({ r: 0xaa / 255, g: 0xbb / 255, b: 0xcc / 255, a: 1 });
  expect(parseColor("rgba(10, 20, 30, 0.5)")).toEqual({ r: 10 / 255, g: 20 / 255, b: 30 / 255, a: 0.5 });
  expect(colorDistance(parseColor("#000")!, parseColor("#fff")!)).toBeCloseTo(1, 2);
  // Two blues the same RGB distance from a third look far less alike than two greys do.
  expect(nearestColorToken("#4f46e6", palette)).toMatchObject({ token: "palette.indigo.500" });
  expect(nearestColorToken("not a color", palette)).toBeUndefined();
});

test("OWN-4: a retired palette's color becomes the token that replaced it, before it could be residue or legacy", () => {
  const palette = { "palette.grey.700": "#4e4e4e", "palette.grey.20": "#f7f7f3" };
  const rules = { bodyColor: "#1d1c1d", colorAliases: { "#54555b": "palette.grey.700", "#303134": "palette.grey.700", "#f7f7f7": "palette.grey.20", "#123456": "palette.nowhere.1" } };
  // Too far from grey 700 to be matched as it, and kept as legacy without the alias.
  expect(classifyColor("rgb(84, 85, 91)", "text", palette, { bodyColor: "#1d1c1d" })).toEqual({ legacy: "rgb(84, 85, 91)" });
  expect(classifyColor("rgb(84, 85, 91)", "text", palette, rules)).toEqual({ token: "palette.grey.700" });
  expect(classifyColor("#54555B", "text", palette, rules)).toEqual({ token: "palette.grey.700" });
  // A dark retired grey is its successor, not the residue it would look like.
  expect(classifyColor("#303134", "text", palette, rules)).toEqual({ token: "palette.grey.700" });
  // A pale one as a background, too.
  expect(classifyColor("#f7f7f7", "background", palette, rules)).toEqual({ token: "palette.grey.20" });
  // An alias to a token this kind of color can't be is no alias.
  expect(classifyColor("#123456", "text", palette, rules)).toEqual({ legacy: "#123456" });
});
