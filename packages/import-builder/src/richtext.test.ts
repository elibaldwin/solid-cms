import { expect, test } from "bun:test";
import { htmlToDoc } from "./richtext";

const tokens = { "palette.purple.600": "#6d28d9", "highlight.yellow": "#fef08a", "text.small": "0.75em", "text.large": "1.5em", "text.huge": "2.5em" };
const convert = (html: string) => {
  const left: string[] = [];
  const doc = htmlToDoc(html, { styles: { headings: [1, 2, 3, 4, 5, 6], colors: "palette", highlights: "highlight", sizes: "text", tables: true }, tokens, rules: { bodyColor: "#111827" }, themes: new Set(["MAGENTA"]), assets: new Set(["a".repeat(32)]), leftover: (kind) => left.push(kind) });
  return { doc, left };
};

test("MAP-4: Quill's HTML becomes a document: marks, headings, lists, tables, a palette color as its token, sizes and highlight themes", () => {
  const { doc, left } = convert(
    '<h2>Rain</h2><p><strong>Bold</strong> and <a href="/answers/x">a link</a><br>next line</p>' +
      '<p><span style="color: rgb(0, 0, 0);">residue</span> <span style="color: #6d28d9;">purple</span> <span style="color: #e11d48;">rose</span> ' +
      '<span class="ql-size-large">large</span> <mark data-highlight-theme="MAGENTA">themed</mark></p>' +
      '<ol><li data-list="bullet">one</li><li data-list="bullet">two</li><li data-list="ordered">first</li></ol>' +
      '<table><tr><td>Month</td><td>Rain</td></tr><tr><td>Jan</td><td>81</td></tr></table>',
  );
  expect(left).toEqual([]);
  expect(doc!.content.map((block) => block.type)).toEqual(["heading", "paragraph", "paragraph", "bulletList", "orderedList", "table"]);
  expect(doc!.content[1]).toEqual({
    type: "paragraph",
    content: [{ type: "text", text: "Bold", marks: [{ type: "bold" }] }, { type: "text", text: " and " }, { type: "text", text: "a link", marks: [{ type: "link", attrs: { href: "/answers/x" } }] }, { type: "hardBreak" }, { type: "text", text: "next line" }],
  });
  const marks = (doc!.content[2]!.content as { text: string; marks?: unknown[] }[]).filter((each) => each.marks).map((each) => [each.text, each.marks]);
  expect(marks).toEqual([
    ["purple", [{ type: "textColor", attrs: { token: "palette.purple.600" } }]],
    ["rose", [{ type: "textColor", attrs: { legacy: "#e11d48" } }]],
    ["large", [{ type: "textSize", attrs: { token: "text.large" } }]],
    ["themed", [{ type: "highlightTheme", attrs: { theme: "MAGENTA" } }]],
  ]);
  expect((doc!.content[3]!.content as unknown[]).length).toBe(2);
  expect(doc!.content[5]).toMatchObject({ type: "table", content: [{ type: "tableRow", content: [{ type: "tableHeader" }, { type: "tableHeader" }] }, { type: "tableRow", content: [{ type: "tableCell" }, { type: "tableCell" }] }] });
});

test("MAP-4: a span whose class names a highlight theme is that theme, and another class is dropped", () => {
  const { doc, left } = convert('<p><span class="magenta">The answer.</span> <span class="other">More.</span></p>');
  expect(left).toEqual([]);
  expect(doc!.content[0]).toEqual({ type: "paragraph", content: [{ type: "text", text: "The answer.", marks: [{ type: "highlightTheme", attrs: { theme: "MAGENTA" } }] }, { type: "text", text: " " }, { type: "text", text: "More." }] });
});

test("MAP-4: what has no place in a document is left out and said by kind; a library image stays", () => {
  const { doc, left } = convert(`<p class="ql-indent-1">indented</p><iframe src="https://example.org"></iframe><script>x()</script><img src="https://cdn.builder.io/api/v1/image/assets%2F0123abcd%2F${"a".repeat(32)}"><img src="https://elsewhere.example.org/x.png"><p><a href="javascript:alert(1)">bad</a></p>`);
  expect(left).toEqual(["indent", "iframe", "script", "image on another host", "unsafe or empty link"]);
  expect(doc!.content).toEqual([
    { type: "paragraph", content: [{ type: "text", text: "indented" }] },
    { type: "image", attrs: { asset: "a".repeat(32) } },
    { type: "paragraph", content: [{ type: "text", text: "bad" }] },
  ]);
  expect(convert("").doc).toBeUndefined();
});

test("RT-6: Quill's indents set paragraphs and headings in where the field allows it, and a flat list's indents nest it", () => {
  const left: string[] = [];
  const doc = htmlToDoc(
    '<p class="ql-indent-2">Set in</p><h2 class="ql-indent-1">Head</h2><p class="ql-indent-12">Far</p>' +
      '<ol><li data-list="bullet">one</li><li data-list="bullet" class="ql-indent-1">one a</li><li data-list="ordered" class="ql-indent-1">first</li><li data-list="bullet">two</li></ol>',
    { styles: { headings: [2] as const, indent: true }, tokens, rules: {}, themes: new Set<string>(), assets: new Set<string>(), leftover: (kind) => left.push(kind) },
  );
  expect(left).toEqual([]);
  const item = (value: string, ...nested: unknown[]) => ({ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: value }] }, ...nested] });
  expect(doc!.content as unknown[]).toEqual([
    { type: "paragraph", attrs: { indent: 2 }, content: [{ type: "text", text: "Set in" }] },
    { type: "heading", attrs: { level: 2, indent: 1 }, content: [{ type: "text", text: "Head" }] },
    { type: "paragraph", attrs: { indent: 8 }, content: [{ type: "text", text: "Far" }] },
    { type: "bulletList", content: [item("one", { type: "bulletList", content: [item("one a")] }, { type: "orderedList", content: [item("first")] }), item("two")] },
  ]);
});

test("OWN-4: a retired palette's color in imported text becomes its successor's token, not a legacy value", () => {
  const html = '<p><span style="color: rgb(84, 85, 91);">retired grey</span> <span style="color: #e11d48;">rose</span></p>';
  const options = { styles: { colors: "palette" }, tokens: { ...tokens, "palette.grey.700": "#4e4e4e" }, themes: new Set<string>(), assets: new Set<string>(), leftover: () => {} };
  const marksOf = (rules: Parameters<typeof htmlToDoc>[1]["rules"]) => (htmlToDoc(html, { ...options, rules })!.content[0]!.content as { text: string; marks?: unknown[] }[]).filter((each) => each.marks).map((each) => [each.text, each.marks]);
  expect(marksOf({ bodyColor: "#111827" })).toEqual([["retired grey", [{ type: "textColor", attrs: { legacy: "rgb(84, 85, 91)" } }]], ["rose", [{ type: "textColor", attrs: { legacy: "#e11d48" } }]]]);
  expect(marksOf({ bodyColor: "#111827", colorAliases: { "#54555b": "palette.grey.700" } })).toEqual([["retired grey", [{ type: "textColor", attrs: { token: "palette.grey.700" } }]], ["rose", [{ type: "textColor", attrs: { legacy: "#e11d48" } }]]]);
});

test("MAP-4: an element's own marks all hold: a bold that sets a color stays bold", () => {
  const { doc } = convert('<p><strong style="color: #6d28d9;"><u>Data summary</u></strong></p>');
  expect(doc!.content[0]!.content).toEqual([{ type: "text", text: "Data summary", marks: [{ type: "bold" }, { type: "textColor", attrs: { token: "palette.purple.600" } }, { type: "underline" }] }]);
});

test("MAP-4: a site's own Quill size is its size token, where the site has one", () => {
  const doc = htmlToDoc('<p><span class="ql-size-display-4">Featured</span> and <span class="ql-size-display-9">odd</span></p>', {
    styles: { headings: [1, 2, 3, 4, 5, 6], colors: "palette", highlights: "highlight", sizes: "text", tables: true },
    tokens: { ...tokens, "text.display-4": "1.25rem" },
    rules: { bodyColor: "#111827" },
    themes: new Set(),
    assets: new Set(),
    leftover: () => {},
  });
  expect(doc!.content[0]!.content).toEqual([
    { type: "text", text: "Featured", marks: [{ type: "textSize", attrs: { token: "text.display-4" } }] },
    { type: "text", text: " and " },
    { type: "text", text: "odd" },
  ]);
});

test("FID-19: bare text after a heading that starts on a new line keeps the blank line live's pre-wrap text draws", () => {
  const { doc } = convert("<h2>Weights</h2>\nThe weight of each.");
  expect(doc!.content.map((block) => block.type)).toEqual(["heading", "paragraph", "paragraph"]);
  expect(doc!.content[1]).toEqual({ type: "paragraph" });
  expect(convert("<h2>Weights</h2>The weight of each.").doc!.content.map((block) => block.type)).toEqual(["heading", "paragraph"]);
});

test("FID-19: bare text that ends in a blank line before a list keeps it, as live's pre-wrap text draws it", () => {
  expect(convert("Three factors:\n\n<ul><li>Births</li></ul>").doc!.content.map((block) => block.type)).toEqual(["paragraph", "paragraph", "bulletList"]);
  expect(convert("Three factors:\n<ul><li>Births</li></ul>").doc!.content.map((block) => block.type)).toEqual(["paragraph", "bulletList"]);
});

test("FID-19: a newline in a paragraph's or heading's own text is a line break, as live's pre-wrap text draws it", () => {
  expect(convert("<p>Most commonly employed in these industries:\n        </p>").doc!.content[0]).toEqual({
    type: "paragraph",
    content: [{ type: "text", text: "Most commonly employed in these industries:" }, { type: "hardBreak" }, { type: "text", text: "        " }],
  });
  expect(convert("<h2>Two\r\nlines</h2>").doc!.content[0]!.content).toEqual([{ type: "text", text: "Two" }, { type: "hardBreak" }, { type: "text", text: "lines" }]);
  // Bare text before a block: spaces after its last newline are its last line, and don't hang off the line before.
  const bare = convert("Most commonly employed in these industries:\n        <ol><li>Education</li></ol>").doc!.content;
  expect(bare.map((block) => block.type)).toEqual(["paragraph", "orderedList"]);
  expect(bare[0]!.content).toEqual([{ type: "text", text: "Most commonly employed in these industries:" }, { type: "hardBreak" }, { type: "text", text: "        " }]);
  // Bare text's newlines stay spaces.
  expect(convert("One\ntwo").doc!.content[0]!.content).toEqual([{ type: "text", text: "One two" }]);
});

test("FID-19: a newline between two blocks is a blank line, as live's pre-wrap text draws it, and not inside a list", () => {
  expect(convert("<h2>Who leads it?</h2>\n<p>An administrator.</p>").doc!.content.map((block) => block.type)).toEqual(["heading", "paragraph", "paragraph"]);
  expect(convert("<h2>Who leads it?</h2><p>An administrator.</p>").doc!.content.map((block) => block.type)).toEqual(["heading", "paragraph"]);
  expect(convert("<p>One.</p>\n").doc!.content.map((block) => block.type)).toEqual(["paragraph", "paragraph"]);
  expect((convert("<ul>\n<li>One</li>\n<li>Two</li></ul>").doc!.content[0]!.content as unknown[]).length).toBe(2);
});

const shape = (html: string) => convert(html).doc?.content.map((block) => (block.type === "paragraph" && !block.content ? "blank" : block.type));

test("PROSE-1: white space between blocks and after the last draws as live's pre-wrap text does, and none before the first", () => {
  // A line for each newline or <br>, one more for spaces after the last of them, one for spaces alone.
  expect(shape("<p>a</p>\n    <p>b</p>")).toEqual(["paragraph", "blank", "blank", "paragraph"]);
  expect(shape("<p>a</p>\n\n<p>b</p>")).toEqual(["paragraph", "blank", "blank", "paragraph"]);
  expect(shape("<p>a</p>  <p>b</p>")).toEqual(["paragraph", "blank", "paragraph"]);
  expect(shape("<p>a</p><br><p>b</p>")).toEqual(["paragraph", "blank", "paragraph"]);
  expect(shape("<p>a</p>\n    <br/>\n    <p>b</p>")).toEqual(["paragraph", "blank", "blank", "blank", "blank", "paragraph"]);
  expect(shape("<p>a</p>  ")).toEqual(["paragraph", "blank"]);
  // Live parses the text as a document first, which drops white space before the first element; a <br> there stays.
  expect(shape("\n<h2>Who does the US import from?</h2>")).toEqual(["heading"]);
  expect(shape("\n<br><p>a</p>")).toEqual(["blank", "paragraph"]);
  // A list is a flex column on live: white space between its items draws nothing.
  expect((convert("<ul>\n<li>One</li>\n<li>Two</li></ul>").doc!.content[0]!.content as unknown[]).length).toBe(2);
});

test("PROSE-2: a paragraph with nothing in it, an empty styled mark alone among it, draws nothing; Quill's blank line stays", () => {
  expect(shape('<p>a</p><p><strong style="color: rgb(84, 85, 91);" class="ql-size-large"></strong></p><p>b</p>')).toEqual(["paragraph", "paragraph"]);
  expect(shape("<p>a</p><p></p><p>b</p>")).toEqual(["paragraph", "paragraph"]);
  expect(shape("<p>a</p><p><br></p><p>b</p>")).toEqual(["paragraph", "blank", "paragraph"]);
});

test("PROSE-6: a heading with nothing in it, white space or an empty styled mark alone, draws nothing and is left out; one that holds a line break is a line", () => {
  expect(shape("<p>a</p><h3></h3><p>b</p>")).toEqual(["paragraph", "paragraph"]);
  expect(shape('<p>a</p><h4><strong class="ql-size-large"></strong></h4><p>b</p>')).toEqual(["paragraph", "paragraph"]);
  expect(shape("<p>a</p><h2> </h2><p>b</p>")).toEqual(["paragraph", "heading", "paragraph"]);
  expect(convert("<p>a</p><h3><br></h3>").doc!.content).toEqual([{ type: "paragraph", content: [{ type: "text", text: "a" }] }, { type: "heading", attrs: { level: 3 } }]);
  expect(convert("<h3>a<br>b</h3>").doc!.content).toEqual([{ type: "heading", attrs: { level: 3 }, content: [{ type: "text", text: "a" }, { type: "hardBreak" }, { type: "text", text: "b" }] }]);
});

test("DESC-1: Quill's empty field, a blank line or a line of spaces, is no document; one with text or an image is", () => {
  for (const html of ["<p><br/></p>", "<p>   </p>", "<p><br></p><p>&nbsp;</p>", "<h2> </h2>"]) expect(convert(html).doc).toBeUndefined();
  expect(shape("<p><br></p><p>Text</p>")).toEqual(["blank", "paragraph"]);
  expect(htmlToDoc("<p><br/></p>", { styles: {}, tokens, themes: new Set(), assets: new Set(), leftover: () => {}, keepBlank: true })).toEqual({ type: "doc", content: [{ type: "paragraph" }] });
  expect(convert(`<p><br></p><img src="https://cdn.builder.io/api/v1/image/assets%2F0123abcd%2F${"a".repeat(32)}">`).doc!.content.map((node) => node.type)).toEqual(["paragraph", "image"]);
});

test("PROSE-3: a pasted code block is a code block, with its label as its language, and its pasted colors not kept", () => {
  const html =
    '<div style="border: 1px solid rgb(216, 222, 228);"><div style="padding: 6px 12px; background-color: rgb(240, 242, 245);">json</div>' +
    '<pre style="background-color: rgb(246, 248, 250); white-space: pre;">{\n  &quot;<span style="color: rgb(184, 10, 24);">name</span>&quot;: 1\n}</pre></div>';
  expect(convert(html).doc!.content).toEqual([{ type: "codeBlock", attrs: { language: "json" }, content: [{ type: "text", text: '{\n  "name": 1\n}' }] }]);
  expect(convert("<pre>x = 1</pre>").doc!.content).toEqual([{ type: "codeBlock", content: [{ type: "text", text: "x = 1" }] }]);
  // A box that isn't a label and preformatted text is read as its blocks.
  expect(shape("<div><p>Note</p><pre>x</pre></div>")).toEqual(["paragraph", "codeBlock"]);
});

test("PROSE-4: the inline styles the conversion doesn't keep are counted by property, and those its marks read aren't", () => {
  const dropped: string[] = [];
  htmlToDoc(
    '<p><span style="color: #6d28d9; line-height: 36px; --tw-ring-offset-width: 0px;">a</span></p><p style="text-align: center;">b</p><img style="margin-top: 48px;" src="https://example.com/x.png">',
    { styles: { colors: "palette" }, tokens, themes: new Set(), assets: new Set(), leftover: () => {}, droppedStyle: (property) => dropped.push(property) },
  );
  expect(dropped.sort()).toEqual(["--* (custom properties)", "line-height", "margin-top", "text-align"]);
});

test("MARK-1: a highlight theme with the color Quill writes beside it is one highlight, the theme", () => {
  const { doc } = convert('<p><span class="ql-size-large"><span data-highlight-theme="MAGENTA" style="background-color: #fef08a;">The answer.</span></span> <span style="background-color: #fef08a;">marked</span></p>');
  const marks = (doc!.content[0]!.content as { text: string; marks?: { type: string }[] }[]).filter((each) => each.marks).map((each) => [each.text, each.marks!.map((mark) => mark.type).sort()]);
  expect(marks).toEqual([
    ["The answer.", ["highlightTheme", "textSize"]],
    ["marked", ["highlight"]],
  ]);
});
