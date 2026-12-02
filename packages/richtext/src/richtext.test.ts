import type { Block, RichTextDoc } from "@cms/core";
import { afterEach, expect, test } from "vitest";
import { cleanPastedHtml, createRichEditor, type RichEditor } from "./index";

const host = {
  image: (asset: string, into: HTMLElement) => void (into.textContent = `image ${asset}`),
  embed: (block: Block, into: HTMLElement) => void (into.textContent = `${block.type}: ${JSON.stringify(block.props)}`),
  embeds: ["Quote"],
};
let editor: RichEditor | undefined;
let changes: RichTextDoc[] = [];
function mount(doc?: RichTextDoc): RichEditor {
  const element = document.createElement("div");
  document.body.append(element);
  changes = [];
  editor = createRichEditor({ element, doc, host, onChange: (next) => void changes.push(next), label: "Body" });
  return editor;
}
afterEach(() => {
  editor?.destroy();
  document.body.replaceChildren();
});
const paste = (target: RichEditor, html: string) => {
  // ProseMirror's own entry point for pasted HTML, which runs the same cleaning a real paste does.
  const view = (target.element as HTMLElement & { editor?: { view: { pasteHTML(html: string, event?: ClipboardEvent): boolean } } }).editor?.view;
  // jsdom has no ClipboardEvent for ProseMirror to make one of.
  view!.pasteHTML(html, new Event("paste") as ClipboardEvent);
  return target.getDoc();
};

test("PLAT-4: the toolbar's commands produce the stored document, and nothing but what was asked for is in it", () => {
  const rich = mount({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Tide tables" }] }] });
  expect(rich.element.getAttribute("role")).toBe("textbox");
  expect(rich.element.getAttribute("aria-label")).toBe("Body");
  expect(rich.element.querySelector("p")?.textContent).toBe("Tide tables");

  rich.run({ type: "heading", level: 2 });
  expect(rich.state().block).toBe("heading2");
  expect(changes.at(-1)).toEqual({ type: "doc", content: [{ type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Tide tables" }] }] });
  rich.run({ type: "paragraph" });
  rich.run({ type: "bulletList" });
  expect(rich.state()).toMatchObject({ bulletList: true, orderedList: false });
  expect(changes.at(-1)!.content[0]).toEqual({ type: "bulletList", content: [{ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Tide tables" }] }] }] });
  rich.run({ type: "orderedList" });
  // A list that starts at 1 says nothing about where it starts.
  expect(changes.at(-1)!.content[0]).toMatchObject({ type: "orderedList" });
  expect(changes.at(-1)!.content[0]).not.toHaveProperty("attrs");
  rich.run({ type: "orderedList" });
  rich.run({ type: "blockquote" });
  expect(changes.at(-1)!.content[0]!.type).toBe("blockquote");
  rich.run({ type: "blockquote" });
  rich.run({ type: "codeBlock" });
  expect(changes.at(-1)!.content[0]).toEqual({ type: "codeBlock", content: [{ type: "text", text: "Tide tables" }] });
  rich.run({ type: "codeBlock" });
  rich.run({ type: "horizontalRule" });
  expect(changes.at(-1)!.content.map((node) => node.type)).toContain("horizontalRule");

  rich.run({ type: "undo" });
  expect(changes.at(-1)!.content.map((node) => node.type)).not.toContain("horizontalRule");
  expect(rich.state().canRedo).toBe(true);
});

test("INLINE-1: the editor leaves the page's text settings alone, so text doesn't reflow when it is clicked", () => {
  mount();
  const css = [...document.querySelectorAll("style")].map((style) => style.textContent).join("");
  expect(css).toContain(".ProseMirror{position:relative;white-space:pre-wrap}");
  expect(css).not.toMatch(/ligatures|font-feature-settings|break-spaces|break-word/);
});

test("PLAT-4: links go to a URL or to a page by id, images and embedded blocks are nodes of their own", () => {
  const rich = mount();
  rich.run({ type: "link", href: "https://example.com", text: "elsewhere" });
  rich.run({ type: "link", ref: "page-about", text: "about us" });
  // A link that would run script is not made.
  rich.run({ type: "link", href: "javascript:alert(1)", text: "bad" });
  rich.run({ type: "image", asset: "asset-harbor" });
  rich.run({ type: "embed", block: { id: "q1", type: "Quote", props: { text: "The sea keeps time." } } });
  const doc = rich.getDoc();
  expect(doc.content[0]).toEqual({
    type: "paragraph",
    content: [
      { type: "text", text: "elsewhere", marks: [{ type: "link", attrs: { href: "https://example.com" } }] },
      { type: "text", text: "about us", marks: [{ type: "link", attrs: { ref: "page-about" } }] },
    ],
  });
  expect(doc.content.slice(1, 3)).toEqual([
    { type: "image", attrs: { asset: "asset-harbor" } },
    { type: "embed", attrs: { block: { id: "q1", type: "Quote", props: { text: "The sea keeps time." } } } },
  ]);
  // The host draws both, and draws them again when asked.
  expect(rich.element.querySelector(".cms-rich-image")?.textContent).toBe("image asset-harbor");
  expect(rich.element.querySelector(".cms-rich-embed")?.textContent).toBe('Quote: {"text":"The sea keeps time."}');

  // The same id replaces the block where it stands.
  rich.run({ type: "embed", block: { id: "q1", type: "Quote", props: { text: "Changed." } } });
  expect(rich.getDoc().content.filter((node) => node.type === "embed")).toEqual([{ type: "embed", attrs: { block: { id: "q1", type: "Quote", props: { text: "Changed." } } } }]);
  expect(rich.element.querySelector(".cms-rich-embed")?.textContent).toBe('Quote: {"text":"Changed."}');

  // An empty document is stored as no content, and setting one doesn't report a change.
  const before = changes.length;
  rich.setDoc({ type: "doc", content: [] });
  expect(rich.getDoc()).toEqual({ type: "doc", content: [] });
  expect(changes.length).toBe(before);
});

const GOOGLE_DOCS = `<meta charset='utf-8'><meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-7b2f1c7e-7fff-1a2b-3c4d-5e6f7a8b9c0d"><h1 dir="ltr" style="line-height:1.38;margin-top:20pt;margin-bottom:6pt;"><span style="font-size:20pt;font-family:Arial,sans-serif;color:#000000;font-weight:400;font-style:normal;white-space:pre-wrap;">Harbor notes</span></h1><p dir="ltr" style="line-height:1.38;margin-top:0pt;margin-bottom:0pt;"><span style="font-size:11pt;font-family:Arial,sans-serif;color:#000000;font-weight:400;font-style:normal;white-space:pre-wrap;">The ferry is </span><span style="font-size:11pt;font-family:Arial,sans-serif;color:#000000;font-weight:700;font-style:normal;white-space:pre-wrap;">late</span><span style="font-size:11pt;font-family:Arial,sans-serif;font-weight:400;font-style:italic;white-space:pre-wrap;"> again</span><span style="font-size:11pt;font-weight:400;"> and </span><a href="https://example.com/timetable" style="text-decoration:none;"><span style="font-size:11pt;color:#1155cc;font-weight:400;text-decoration:underline;white-space:pre-wrap;">the timetable</span></a><span style="font-weight:400;"> says so.</span></p><br /><ul style="margin-top:0;margin-bottom:0;padding-inline-start:48px;"><li dir="ltr" style="list-style-type:disc;font-size:11pt;" aria-level="1"><p dir="ltr" style="line-height:1.38;" role="presentation"><span style="font-size:11pt;font-weight:400;">Ropes</span></p></li><li dir="ltr" style="list-style-type:disc;"><p dir="ltr" role="presentation"><span style="font-weight:400;">Fenders</span></p></li></ul><p><span style="font-weight:400;"><img src="https://lh3.googleusercontent.com/abc" width="200" height="100" /></span></p></b>`;

const WORD = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta name=Generator content="Microsoft Word 15"><style><!-- p.MsoNormal {margin:0cm; font-family:"Calibri",sans-serif;} --></style><!--[if gte mso 9]><xml><w:WordDocument><w:View>Normal</w:View></w:WordDocument></xml><![endif]--></head><body lang=EN-GB style='tab-interval:36.0pt'><!--StartFragment--><h1 style='mso-style-name:Heading 1'>Minutes<o:p></o:p></h1><p class=MsoNormal><b><span style='font-family:"Calibri",sans-serif'>Present:</span></b><span style='color:red'> the <i>whole</i> committee.<o:p></o:p></span></p><p class=MsoListParagraphCxSpFirst style='text-indent:-18.0pt;mso-list:l0 level1 lfo1'><![if !supportLists]><span style='font-family:Symbol;mso-list:Ignore'>·<span style='font:7.0pt "Times New Roman"'>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; </span></span><![endif]>Budget<o:p></o:p></p><p class=MsoListParagraphCxSpLast style='text-indent:-18.0pt;mso-list:l0 level1 lfo1'><![if !supportLists]><span style='font-family:Symbol;mso-list:Ignore'>·<span style='font:7.0pt "Times New Roman"'>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; </span></span><![endif]>Moorings<o:p></o:p></p><p class=MsoListParagraphCxSpFirst style='mso-list:l1 level1 lfo2'><span style='mso-list:Ignore'>1.<span style='font:7.0pt "Times New Roman"'>&nbsp;&nbsp;&nbsp; </span></span>First<o:p></o:p></p><p class=MsoNormal><o:p>&nbsp;</o:p></p><!--EndFragment--></body></html>`;

test("PLAT-4: a paste from Google Docs keeps its structure and loses everything else", () => {
  const cleaned = cleanPastedHtml(GOOGLE_DOCS);
  expect(cleaned).not.toMatch(/style=|dir=|docs-internal|<span|<img|<meta|font-/);
  const doc = paste(mount(), GOOGLE_DOCS);
  expect(doc.content).toEqual([
    // The document's title is a heading here, not a page title.
    { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Harbor notes" }] },
    {
      type: "paragraph",
      content: [
        { type: "text", text: "The ferry is " },
        { type: "text", text: "late", marks: [{ type: "bold" }] },
        { type: "text", text: " again", marks: [{ type: "italic" }] },
        { type: "text", text: " and " },
        { type: "text", text: "the timetable", marks: [{ type: "link", attrs: { href: "https://example.com/timetable" } }] },
        { type: "text", text: " says so." },
      ],
    },
    {
      type: "bulletList",
      content: ["Ropes", "Fenders"].map((text) => ({ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text }] }] })),
    },
  ]);
});

test("PLAT-4: a paste from Word loses its markup, and its typed bullets become lists", () => {
  const cleaned = cleanPastedHtml(WORD);
  expect(cleaned).not.toMatch(/mso|Mso|<o:p|<!--|class=|style=|<xml|Calibri|color/);
  const doc = paste(mount(), WORD);
  const item = (text: string) => ({ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text }] }] });
  expect(doc.content).toEqual([
    { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Minutes" }] },
    {
      type: "paragraph",
      content: [
        { type: "text", text: "Present:", marks: [{ type: "bold" }] },
        { type: "text", text: " the " },
        { type: "text", text: "whole", marks: [{ type: "italic" }] },
        { type: "text", text: " committee." },
      ],
    },
    { type: "bulletList", content: [item("Budget"), item("Moorings")] },
    { type: "orderedList", content: [item("First")] },
  ]);
});

test("PLAT-4: pasted markup can't bring script, unsafe links or foreign embeds with it", () => {
  const doc = paste(mount(), '<p onclick="steal()">Hello <a href="javascript:alert(1)">there</a><script>alert(2)</script></p><div data-embed=\'{"id":"x","type":"Admin","props":{}}\'></div><iframe src="https://evil.example"></iframe>');
  expect(doc.content).toEqual([{ type: "paragraph", content: [{ type: "text", text: "Hello there" }] }]);
  expect(JSON.stringify(doc)).not.toMatch(/javascript|onclick|Admin|iframe|script/);
});

test("NOTES-1: notes on words are drawn over the first place each appears while the text is edited, follow its edits, and stay out of the document", () => {
  const element = document.createElement("div");
  document.body.append(element);
  const mark = () => Object.assign(document.createElement("span"), { className: "cms-annotation-open", textContent: "†" });
  const doc: RichTextDoc = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "The tide rises, and the tide falls at the harbor." }] }] };
  changes = [];
  editor = createRichEditor({ element, doc, host, onChange: (next) => void changes.push(next), notes: [{ words: "tide", mark }, { words: "tide", mark }, { words: "moon", mark }] });
  const noted = () => [...element.querySelectorAll(".cms-annotation-text")].map((each) => each.textContent);
  // Two notes on the same words take its first two places; one whose words aren't there is drawn nowhere.
  expect(noted()).toEqual(["tide", "tide"]);
  expect(element.querySelectorAll(".cms-annotation-open")).toHaveLength(2);
  expect(element.querySelector(".cms-annotation-text + .cms-annotation-open")).not.toBeNull();

  const view = (element as HTMLElement & { editor?: { view: { state: { tr: { insertText(text: string, at: number): unknown } }; dispatch(tr: unknown): void } } }).editor!.view;
  view.dispatch(view.state.tr.insertText("Here: ", 1));
  expect(noted()).toEqual(["tide", "tide"]);
  expect(element.textContent).toContain("Here: The tide");
  expect(changes.at(-1)).toEqual({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Here: The tide rises, and the tide falls at the harbor." }] }] });
  expect(JSON.stringify(editor.getDoc())).not.toContain("annotation");
});
