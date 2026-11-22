import { expect, test } from "bun:test";
import { colorKey } from "./palette";

test("a palette color is found whatever syntax the content writes it in", () => {
  expect(colorKey("rgba(205, 224, 255, 1)")).toBe("#cde0ff");
  expect(colorKey(" #CDE0FF ")).toBe("#cde0ff");
  expect(colorKey("rgb(205 224 255)")).toBe("#cde0ff");
  expect(colorKey("rgba(0, 0, 0, 0.5)")).toBe("#00000080");
  expect(colorKey("Transparent")).toBe("transparent");
});
