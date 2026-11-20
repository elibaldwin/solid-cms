import type { Block, RichTextDoc } from "@cms/core";
import { afterEach, expect, test } from "vitest";
import { createRichEditor, type RichEditor, type RichHost } from "./index";

const tokens = { "palette.purple.600": "#6d28d9", "palette.green.500": "#22c55e", "highlight.yellow": "#fef08a", "text.sm": "0.875rem", "text.lg": "1.25rem" };
const host: RichHost = {
  image: (asset: string, into: HTMLElement) => void (into.textContent = asset),
  embed: (block: Block, into: HTMLElement) => void (into.textContent = block.type),
  styles: { headings: [1, 2, 3, 4, 5, 6], colors: "palette", highlights: "highlight", sizes: "text" },
  tokens,
  colorRules: { bodyColor: "#4e4e4e" },
};
let editor: RichEditor | undefined;
const mount = (doc?: RichTextDoc, given = host) => {
  const element = document.createElement("div");
  document.body.append(element);
  editor = createRichEditor({ element, doc, host: given, onChange: () => {} });
  return editor;
};
afterEach(() => {
  editor?.destroy();
  document.body.replaceChildren();
});
const paste = (target: RichEditor, html: string) => {
  const view = (target.element as HTMLElement & { editor?: { view: { pasteHTML(html: string, event?: ClipboardEvent): boolean } } }).editor?.view;
  view!.pasteHTML(html, new Event("paste") as ClipboardEvent);
  return target.getDoc();
};
const text = (value: string, ...marks: { type: string; attrs?: Record<string, string> }[]) => ({ type: "text", text: value, ...(marks.length ? { marks } : {}) }) as RichTextDoc["content"][number];

test("RT-1: each new mark and every allowed heading level round-trip through the editor unchanged", () => {
  const doc: RichTextDoc = {
    type: "doc",
    content: [
      { type: "heading", attrs: { level: 1 }, content: [text("One")] },
      { type: "heading", attrs: { level: 6 }, content: [text("Six")] },
      {
        type: "paragraph",
        content: [
          text("u", { type: "underline" }),
          text("2", { type: "superscript" }),
          text("x", { type: "subscript" }),
          text("purple", { type: "textColor", attrs: { token: "palette.purple.600" } }),
          text("marked", { type: "highlight", attrs: { token: "highlight.yellow" } }),
          text("big", { type: "textSize", attrs: { token: "text.lg" } }),
          text("old", { type: "textColor", attrs: { legacy: "#e11d48" } }),
        ],
      },
    ],
  };
  const rich = mount(doc);
  expect(rich.getDoc()).toEqual(doc);
  // Drawn from the token's custom property, with its value as the fallback, never a literal of its own; legacy is flagged.
  expect(rich.element.querySelector('[data-token="palette.purple.600"]')?.getAttribute("style")).toBe("color: var(--palette-purple-600, #6d28d9);");
  expect(rich.element.querySelector("[data-legacy]")?.className).toBe("cms-rich-legacy");
});

test("RT-1 and RT-2: commands set a token's color, take it off, and snap a legacy value to the nearest token", () => {
  const rich = mount({ type: "doc", content: [{ type: "paragraph", content: [text("Hello", { type: "textColor", attrs: { legacy: "#6e2ad8" } })] }] });
  const select = (from: number, to: number) => (rich.element as HTMLElement & { editor: { commands: { setTextSelection(range: { from: number; to: number }): void } } }).editor.commands.setTextSelection({ from, to });
  select(2, 3);
  expect(rich.state().textColor).toEqual({ legacy: "#6e2ad8" });
  rich.run({ type: "snapLegacy", mark: "textColor" });
  expect(rich.getDoc().content[0]!.content).toEqual([text("Hello", { type: "textColor", attrs: { token: "palette.purple.600" } })]);
  select(1, 6);
  rich.run({ type: "textColor", token: "palette.green.500" });
  rich.run({ type: "underline" });
  rich.run({ type: "superscript" });
  expect(rich.state()).toMatchObject({ underline: true, superscript: true, textColor: { token: "palette.green.500" } });
  rich.run({ type: "subscript" });
  expect(rich.state()).toMatchObject({ superscript: false, subscript: true });
  rich.run({ type: "textColor", token: null });
  expect(rich.state().textColor).toBeNull();
});

test("RT-3: a paste from Google Docs keeps bold, links and lists, drops residue colors, maps palette colors to tokens and keeps others as legacy", () => {
  // Shaped like what Google Docs puts on the clipboard: a <b> of normal weight around everything, spans with styles.
  const googleDocs =
    '<meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-1"><p dir="ltr"><span style="font-size:11pt;color:#000000;font-weight:700;">Bold</span>' +
    '<span style="font-size:11pt;color:#4e4e4e;"> body </span><span style="font-size:11pt;color:#6d28d9;">purple</span>' +
    '<span style="font-size:11pt;color:#e11d48;"> red</span> <a href="https://example.org/tides"><span style="color:#1155cc;text-decoration:underline;">a link</span></a></p>' +
    '<ul><li dir="ltr"><p dir="ltr"><span style="font-size:11pt;color:windowtext;">One</span></p></li><li><p><span style="background-color:#ffffff;">Two</span></p></li></ul></b>';
  const doc = paste(mount(), googleDocs);
  const json = JSON.stringify(doc);
  expect(doc.content[0]!.content).toEqual([
    text("Bold", { type: "bold" }),
    text(" body "),
    text("purple", { type: "textColor", attrs: { token: "palette.purple.600" } }),
    text(" red", { type: "textColor", attrs: { legacy: "#e11d48" } }),
    text(" "),
    text("a link", { type: "link", attrs: { href: "https://example.org/tides" } }, { type: "textColor", attrs: { legacy: "#1155cc" } }),
  ]);
  expect(doc.content[1]!.type).toBe("bulletList");
  expect(json).not.toContain("#000000");
  expect(json).not.toContain("windowtext");
  expect(json).not.toContain("#ffffff");
  // A field with no color group takes no colors at all.
  editor?.destroy();
  const plain = paste(mount(undefined, { ...host, styles: {} }), googleDocs);
  expect(JSON.stringify(plain)).not.toContain("textColor");
});
