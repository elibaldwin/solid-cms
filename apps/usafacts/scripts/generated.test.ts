import { expect, test } from "bun:test";
import mapping from "../src/schema/mapping.json";
import config from "../cms.config";

// GEN-5: the schema generated from the export is a valid config, with every component Builder knew.
test("GEN-1 to GEN-5: the generated schema loads, with its page types, types, tokens and 140+ components", () => {
  expect(config.components.size).toBeGreaterThanOrEqual(140);
  // Builder's built-ins that are blocks here, and placeholders for everything else.
  for (const name of ["Box", "Button", "Columns", "Image", "RawHtml", "RichText"]) expect(config.components.has(name)).toBe(true);
  expect(mapping.components).toMatchObject({ Text: "RichText", "Custom Code": "RawHtml", Embed: "RawHtml", "": "Box", Symbol: "fragment" });
  // The breakpoints the content's styles name, and the design system's two wider ones.
  expect(Object.keys(config.tokens).filter((name) => name.startsWith("breakpoint."))).toEqual(["breakpoint.md", "breakpoint.lg", "breakpoint.xl", "breakpoint.2xl"]);
  // Quill's three sizes, and the site's own display sizes (ql-size-display-0 to 4).
  expect(Object.keys(config.tokens).filter((name) => name.startsWith("text."))).toEqual(["text.small", "text.large", "text.huge", "text.display-0", "text.display-1", "text.display-2", "text.display-3", "text.display-4"]);
  expect(Object.keys(config.richText.highlightThemes ?? {})).toEqual(["DEFAULT", "MAGENTA", "BLUE", "GREEN", "PURPLE", "INDIGO", "LAVENDER", "RED", "ANSWER"]);
  expect([...config.pages.values()].every((page) => page.route.endsWith("/*path"))).toBe(true);
});
