import { defineConfig, type BlockStyles } from "@cms/core";
import { expect, test } from "vitest";
import { anySet, changesFor, changesForAll, expandBox, originLabel, overriddenAt, parseLength, resolveStyle, tokenChoices, tokenGroupFor, valueAt, type Scope } from "./model";

const breakpoints = ["md", "lg"];
const scope = (breakpoint: string, state = ""): Scope => ({ breakpoint, state, breakpoints });
const styles: BlockStyles = {
  "": { color: { token: "color.brand" }, padding: { raw: "8px 16px" }, margin: { token: "spacing.4" } },
  md: { color: { raw: "red" }, "padding-top": { raw: "0px" } },
  ":hover": { color: { raw: "blue" } },
  "lg:hover": { opacity: { raw: "0.5" } },
};

test("STYLEUI-3: a property is set here, inherited from a narrower breakpoint or the default state, or unset", () => {
  expect(resolveStyle(styles, scope(""), "color")).toEqual({ status: "set", value: { token: "color.brand" } });
  expect(resolveStyle(styles, scope("md"), "color")).toEqual({ status: "set", value: { raw: "red" } });
  // lg sets no color: md's applies there too, and says so.
  expect(resolveStyle(styles, scope("lg"), "color")).toEqual({ status: "inherited", value: { raw: "red" }, from: { breakpoint: "md", state: "" } });
  expect(resolveStyle(styles, scope(""), "opacity")).toEqual({ status: "unset" });
  // A wider breakpoint's value never applies at a narrower one.
  expect(resolveStyle(styles, scope("md", "hover"), "opacity")).toEqual({ status: "unset" });

  // States: the state's own value first, at this or a narrower breakpoint, then the default state's.
  expect(resolveStyle(styles, scope("", "hover"), "color")).toEqual({ status: "set", value: { raw: "blue" } });
  expect(resolveStyle(styles, scope("lg", "hover"), "color")).toEqual({ status: "inherited", value: { raw: "blue" }, from: { breakpoint: "", state: "hover" } });
  expect(resolveStyle(styles, scope("md", "active"), "color")).toEqual({ status: "inherited", value: { raw: "red" }, from: { breakpoint: "md", state: "" } });
  expect(resolveStyle(styles, scope("lg", "hover"), "opacity")).toEqual({ status: "set", value: { raw: "0.5" } });

  expect(originLabel({ breakpoint: "md", state: "" }, scope("lg"))).toBe("from md");
  expect(originLabel({ breakpoint: "", state: "" }, scope("lg"))).toBe("from base");
  expect(originLabel({ breakpoint: "", state: "hover" }, scope("lg", "hover"))).toBe("from base");
  expect(originLabel({ breakpoint: "md", state: "" }, scope("md", "hover"))).toBe("from default state");
  expect(originLabel({ breakpoint: "", state: "" }, scope("md", "hover"))).toBe("from base, default state");

  expect(anySet(styles, scope("md"), ["color", "width"])).toBe(true);
  expect(anySet(styles, scope("lg"), ["color", "width"])).toBe(false);
  expect(anySet(styles, scope(""), ["padding-left"])).toBe(true);
});

test("a box shorthand is read side by side, and written out before one side changes", () => {
  expect([expandBox("1px"), expandBox("1px 2px"), expandBox("1px 2px 3px"), expandBox("1px 2px 3px 4px"), expandBox("calc(1px + 2px) var(--x, 0)")]).toEqual([
    ["1px", "1px", "1px", "1px"],
    ["1px", "2px", "1px", "2px"],
    ["1px", "2px", "3px", "2px"],
    ["1px", "2px", "3px", "4px"],
    ["calc(1px + 2px)", "var(--x, 0)", "calc(1px + 2px)", "var(--x, 0)"],
  ]);
  expect(valueAt(styles[""], "padding-left")).toEqual({ raw: "16px" });
  expect(valueAt(styles[""], "margin-bottom")).toEqual({ token: "spacing.4" });
  expect(resolveStyle(styles, scope("md"), "padding-top")).toEqual({ status: "set", value: { raw: "0px" } });
  expect(resolveStyle(styles, scope("md"), "padding-left")).toEqual({ status: "inherited", value: { raw: "16px" }, from: { breakpoint: "", state: "" } });

  // Changing one side of a shorthand keeps the other three.
  expect(changesFor(styles[""], "padding-left", { raw: "4px" })).toEqual({
    padding: null,
    "padding-top": { raw: "8px" },
    "padding-right": { raw: "16px" },
    "padding-bottom": { raw: "8px" },
    "padding-left": { raw: "4px" },
  });
  expect(changesFor(styles.md, "padding-left", { raw: "4px" })).toEqual({ "padding-left": { raw: "4px" } });
  expect(changesFor(styles[""], "color", null)).toEqual({ color: null });
  expect(changesForAll("margin", { raw: "0" })).toEqual({ margin: { raw: "0" }, "margin-top": null, "margin-right": null, "margin-bottom": null, "margin-left": null });
});

test("STYLEUI-2: each property is offered the tokens that fit it, with both scheme values where a token has them", () => {
  expect(["color", "background-color", "padding-top", "gap", "font-size", "border-top-left-radius", "box-shadow", "max-width", "display"].map(tokenGroupFor)).toEqual([
    "color", "color", "spacing", "spacing", "text", "radius", "shadow", "size", undefined,
  ]);
  const config = defineConfig({ tokens: { color: { brand: { $value: "#00f" }, surface: { $value: { light: "#fff", dark: "#111" } } }, spacing: { 4: { $value: "1rem" } } } });
  expect(tokenChoices(config, "color")).toEqual([
    { name: "color.brand", label: "brand", value: "#00f", dark: undefined },
    { name: "color.surface", label: "surface", value: "#fff", dark: "#111" },
  ]);
  expect(tokenChoices(config, tokenGroupFor("width"))).toEqual([]);
  expect([parseLength("1.5rem"), parseLength("-4px"), parseLength("50%"), parseLength("12"), parseLength("auto"), parseLength("calc(1px)")]).toEqual([
    { value: 1.5, unit: "rem" }, { value: -4, unit: "px" }, { value: 50, unit: "%" }, { value: 12, unit: "" }, undefined, undefined,
  ]);
});

test("BP-3: a wider breakpoint in force at the canvas's width that sets the property, in the same state, hides the one edited", () => {
  const styles: BlockStyles = { "": { color: { raw: "red" }, gap: { raw: "1px" } }, md: { color: { raw: "blue" } }, lg: { color: { raw: "green" } }, "md:hover": { gap: { raw: "2px" } } };
  const scope = (breakpoint: string, inForce: string[], state = ""): Scope => ({ breakpoint, state, breakpoints: ["md", "lg"], inForce });
  expect(overriddenAt(styles, scope("", ["md", "lg"]), "color")).toBe("lg");
  expect(overriddenAt(styles, scope("", ["md"]), "color")).toBe("md");
  expect(overriddenAt(styles, scope("md", ["md", "lg"]), "color")).toBe("lg");
  expect(overriddenAt(styles, scope("lg", ["md", "lg"]), "color")).toBeUndefined();
  expect(overriddenAt(styles, scope("", []), "color")).toBeUndefined();
  // Another state's value doesn't hide this one's.
  expect(overriddenAt(styles, scope("", ["md", "lg"]), "gap")).toBeUndefined();
  expect(overriddenAt(styles, scope("", ["md", "lg"], "hover"), "gap")).toBe("md");
});
