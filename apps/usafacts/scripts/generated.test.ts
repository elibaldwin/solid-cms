import { expect, test } from "bun:test";
import mapping from "../src/generated/mapping.json";
import config from "../cms.config";

// GEN-5: the schema generated from the export is a valid config, with every component Builder knew.
test("GEN-1 to GEN-5: the generated schema loads, with its page types, types, tokens and 140+ components", () => {
  expect(config.components.size).toBeGreaterThanOrEqual(140);
  // Builder's built-ins that are blocks here, and placeholders for everything else.
  for (const name of ["Box", "Button", "Columns", "Image", "RawHtml", "RichText"]) expect(config.components.has(name)).toBe(true);
  expect(mapping.components).toMatchObject({ Text: "RichText", "Custom Code": "RawHtml", Embed: "RawHtml", "": "Box", Symbol: "fragment" });
  expect(Object.keys(config.tokens).filter((name) => name.startsWith("breakpoint."))).toEqual(["breakpoint.md", "breakpoint.lg"]);
  // The 15 theme-color entries, each a ramp of steps.
  expect(new Set(Object.keys(config.tokens).filter((name) => name.startsWith("palette.")).map((name) => name.split(".")[1])).size).toBe(15);
  expect(Object.keys(config.tokens).filter((name) => name.startsWith("text."))).toEqual(["text.small", "text.large", "text.huge"]);
  expect(Object.keys(config.richText.highlightThemes ?? {})).toEqual(["DEFAULT", "MAGENTA", "BLUE", "GREEN", "PURPLE", "INDIGO"]);
  expect([...config.pages.values()].every((page) => page.route.endsWith("/*path"))).toBe(true);
});
