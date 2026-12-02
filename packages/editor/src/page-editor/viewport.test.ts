import { defineConfig } from "@cms/core";
import { expect, test } from "vitest";
import { activeBreakpoint, breakpointsPx, defaultPresets, presetsOf, readView, scaleFor, snapWidth, widthFor, writeView } from "./viewport";

const config = (breakpoints: Record<string, string>, editor = {}) =>
  defineConfig({ tokens: { breakpoint: Object.fromEntries(Object.entries(breakpoints).map(([name, value]) => [name, { $value: value }])) }, editor });

test("VIEW-1: the default presets are placed by the site's breakpoints", () => {
  const sizes = (breakpoints: Record<string, string>) => defaultPresets(breakpointsPx(config(breakpoints))).map((preset) => [preset.name, preset.width, preset.height]);
  expect(sizes({ md: "768px", lg: "1024px" })).toEqual([["Desktop", 1440, undefined], ["Tablet", 768, 1024], ["Mobile", 390, 844]]);
  // Tablet lands on the breakpoint nearest 768px, Desktop reaches the widest, Mobile stays under the first.
  expect(sizes({ sm: "40rem", md: "48rem", lg: "64rem", xl: "96rem" })).toEqual([["Desktop", 1536, undefined], ["Tablet", 768, 1024], ["Mobile", 390, 844]]);
  expect(sizes({ phone: "360px", tablet: "820px" })).toEqual([["Desktop", 1440, undefined], ["Tablet", 820, 1024], ["Mobile", 359, 844]]);
  expect(sizes({})).toEqual([["Desktop", 1440, undefined], ["Tablet", 768, 1024], ["Mobile", 390, 844]]);
});

test("VIEW-3: host presets extend the defaults or replace them, and a user's own come last", () => {
  const small = { name: "Small phone", width: 360, height: 740 };
  const names = (editor: object, saved = [{ name: "Mine", width: 500 }]) => presetsOf(config({ md: "768px" }, editor), saved).map((preset) => `${preset.name}:${preset.source}`);
  expect(names({ viewports: [small] })).toEqual(["Desktop:default", "Tablet:default", "Mobile:default", "Small phone:host", "Mine:user"]);
  expect(names({ viewports: [small], defaultViewports: false }, [])).toEqual(["Small phone:host"]);
});

test("VIEW-5 and BP-2: the breakpoint in force at a width, and the width that shows a breakpoint", () => {
  const breakpoints = breakpointsPx(config({ md: "768px", lg: "1024px" }));
  expect([390, 767, 768, 1023, 1024, 1440].map((width) => activeBreakpoint(breakpoints, width))).toEqual(["", "", "md", "md", "lg", "lg"]);
  expect(["", "md", "lg"].map((name) => widthFor(breakpoints, name))).toEqual([390, 768, 1024]);
  // Each of those widths shows the breakpoint it was chosen for.
  for (const name of ["", "md", "lg"]) expect(activeBreakpoint(breakpoints, widthFor(breakpoints, name))).toBe(name);
  expect([760, 775, 780, 1030].map((width) => snapWidth(breakpoints, width))).toEqual([768, 768, 780, 1024]);
});

test("VIEW-4: fit shrinks the preview to the room there is and never enlarges it; other zooms are exact", () => {
  expect(scaleFor("fit", { width: 1440, height: null }, { width: 720, height: 600 })).toBe(0.5);
  expect(scaleFor("fit", { width: 390, height: 844 }, { width: 720, height: 422 })).toBe(0.5);
  expect(scaleFor("fit", { width: 390, height: null }, { width: 720, height: 600 })).toBe(1);
  expect(scaleFor(1.25, { width: 1440, height: null }, { width: 720, height: 600 })).toBe(1.25);
});

test("VIEW-9: the view round-trips through the URL, and nonsense in it is ignored", () => {
  const view = { viewport: { width: 768, height: 1024 }, zoom: 0.75, scheme: "dark" } as const;
  expect(writeView("?keep=1", view)).toBe("?keep=1&w=768&h=1024&zoom=75&scheme=dark");
  expect(readView(writeView("", view))).toEqual(view);
  expect(readView(writeView("?h=5", { viewport: { width: 1440, height: null }, zoom: "fit", scheme: "system" }))).toEqual({ viewport: { width: 1440, height: null }, zoom: "fit", scheme: "system" });
  expect(readView("?w=abc&zoom=33&scheme=sepia")).toEqual({});
});
