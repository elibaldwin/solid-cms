import { expect, test } from "bun:test";
import { defineConfig } from "../config/define";
import { page } from "../schema/config";
import { f, type RichTextDoc } from "../schema/fields";
import { validateEntry } from "./validate";
import { tokensCss } from "../style/styles";
import { designMarkCss, legacyMarks } from "./richtext";

const article = page("article", {
  route: "/*path",
  fields: { title: f.text(), body: f.richText({ headings: [1, 2, 3, 4, 5, 6], colors: "palette", highlights: "highlight", sizes: "text", tables: true }), plain: f.richText(), indented: f.richText({ indent: true }) },
  allow: [],
});
const config = defineConfig({
  pages: [article],
  tokens: { palette: { purple: { 600: { $value: "#6d28d9" } } }, highlight: { yellow: { $value: "#fef08a" } }, text: { lg: { $value: "1.25rem" } } },
  richText: { highlightThemes: { MAGENTA: "highlight.yellow" } },
});
const doc = (...content: RichTextDoc["content"]): RichTextDoc => ({ type: "doc", content });
const text = (value: string, ...marks: { type: string; attrs?: Record<string, string> }[]) => ({ type: "text", text: value, marks } as RichTextDoc["content"][number]);
const check = (body: RichTextDoc, field = "body") => validateEntry(config, "article", { title: "T", path: "/t", blocks: [], [field]: body }).map((issue) => issue.message);

test("RT-1: underline, superscript, subscript, every heading level the field allows, and colors, highlights and sizes from its token groups", () => {
  const body = doc(
    { type: "heading", attrs: { level: 1 }, content: [text("One")] },
    { type: "heading", attrs: { level: 6 }, content: [text("Six")] },
    {
      type: "paragraph",
      content: [
        text("under", { type: "underline" }),
        text("2", { type: "superscript" }),
        text("x", { type: "subscript" }),
        text("purple", { type: "textColor", attrs: { token: "palette.purple.600" } }),
        text("marked", { type: "highlight", attrs: { token: "highlight.yellow" } }),
        text("big", { type: "textSize", attrs: { token: "text.lg" } }),
      ],
    },
  );
  expect(check(body)).toEqual([]);
  // A round trip through JSON, as the store makes, changes nothing.
  expect(check(JSON.parse(JSON.stringify(body)) as RichTextDoc)).toEqual([]);
  // Tokens only, from the field's own groups; and a field that names no group allows no color.
  expect(check(doc({ type: "paragraph", content: [text("x", { type: "textColor", attrs: { token: "highlight.yellow" } })] }))).toEqual(["uses a text color that isn't a palette token"]);
  expect(check(doc({ type: "paragraph", content: [text("x", { type: "textColor", attrs: { token: "palette.purple.600" } })] }), "plain")).toEqual(["uses a text color, which this text doesn't allow"]);
  expect(check(doc({ type: "heading", attrs: { level: 1 }, content: [text("One")] }), "plain")).toEqual(["has a heading of level 1, which this text doesn't allow"]);
});

test("RT-1 and RT-2: a token renders as its custom property, never its value; an off-palette value is kept as a flagged legacy value", () => {
  expect(designMarkCss({ type: "textColor", attrs: { token: "palette.purple.600" } })).toBe("color:var(--palette-purple-600)");
  expect(designMarkCss({ type: "highlight", attrs: { token: "highlight.yellow" } })).toBe("background-color:var(--highlight-yellow)");
  expect(designMarkCss({ type: "textSize", attrs: { token: "text.lg" } })).toBe("font-size:var(--text-lg)");
  expect(designMarkCss({ type: "textColor", attrs: { legacy: "#e11d48" } })).toBe("color:#e11d48");
  expect(designMarkCss({ type: "textColor", attrs: { legacy: "red;}body{x:y" } })).toBeUndefined();
  const body = doc({ type: "paragraph", content: [text("old", { type: "textColor", attrs: { legacy: "#e11d48" } }), text("big", { type: "textSize", attrs: { legacy: "22px" } })] });
  expect(check(body)).toEqual([]);
  expect(legacyMarks(body)).toEqual([
    { type: "textColor", value: "#e11d48", text: "old" },
    { type: "textSize", value: "22px", text: "big" },
  ]);
  expect(check(doc({ type: "paragraph", content: [text("bad", { type: "textSize", attrs: { legacy: "huge" } })] }))).toEqual(["has a text size that is neither a token nor a valid value"]);
});

test("RT-5: a highlight theme is a name the site's config gives a token, drawn through a custom property of its own", () => {
  expect(check(doc({ type: "paragraph", content: [text("x", { type: "highlightTheme", attrs: { theme: "MAGENTA" } })] }))).toEqual([]);
  expect(check(doc({ type: "paragraph", content: [text("x", { type: "highlightTheme", attrs: { theme: "TEAL" } })] }))).toEqual(['uses highlight theme "TEAL", which the site doesn\'t define']);
  expect(designMarkCss({ type: "highlightTheme", attrs: { theme: "MAGENTA" } })).toBe("background-color:var(--highlight-theme-magenta)");
  expect(tokensCss(config)).toContain("--highlight-theme-magenta:var(--highlight-yellow)");
});

test("RT-4: a table is a header row, then rows of cells of inline content, and only where the field allows tables", () => {
  const cell = (type: "tableHeader" | "tableCell", value: string) => ({ type, content: [text(value)] });
  const row = (...cells: ReturnType<typeof cell>[]) => ({ type: "tableRow", content: cells });
  const table = { type: "table", content: [row(cell("tableHeader", "Month"), cell("tableHeader", "Rain")), row(cell("tableCell", "Jan"), cell("tableCell", "81 mm"))] };
  expect(check(doc(table as RichTextDoc["content"][number]))).toEqual([]);
  expect(check(doc(table as RichTextDoc["content"][number]), "plain")).toEqual(["has a table, which this text doesn't allow"]);
  const headless = { type: "table", content: [row(cell("tableCell", "Jan"), cell("tableCell", "81 mm"))] };
  expect(check(doc(headless as RichTextDoc["content"][number]))).toEqual(["has a table whose first row isn't its header"]);
  const nested = { type: "table", content: [row(cell("tableHeader", "A")), { type: "tableRow", content: [{ type: "tableCell", content: [{ type: "paragraph", content: [text("x")] }] }] }] };
  expect(check(doc(nested as RichTextDoc["content"][number]))).toEqual(["has a table cell holding more than text"]);
});

test("RT-6: paragraphs and headings are set in by 1 to 8 steps, only where the field allows it", () => {
  const set = (indent: unknown) => doc({ type: "paragraph", attrs: { indent } as never, content: [text("In")] }, { type: "heading", attrs: { level: 2, indent } as never, content: [text("Head")] });
  expect(check(set(1), "indented")).toEqual([]);
  expect(check(set(8), "indented")).toEqual([]);
  expect(check(set(9), "indented")).toEqual(Array(2).fill("has an indent of 9, which must be a whole number from 1 to 8"));
  expect(check(set(1.5), "indented")).toEqual(Array(2).fill("has an indent of 1.5, which must be a whole number from 1 to 8"));
  expect(check(set(2), "plain")).toEqual(Array(2).fill("is indented, which this text doesn't allow"));
});
