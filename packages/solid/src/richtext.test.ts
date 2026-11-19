import type { RichTextDoc } from "@cms/core";
import { expect, test } from "vitest";
import { docToHtml, elementToDoc } from "./richtext";

const doc: RichTextDoc = {
  type: "doc",
  content: [
    { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Title" }] },
    {
      type: "paragraph",
      content: [
        { type: "text", text: "Plain <b> & " },
        { type: "text", text: "bold", marks: [{ type: "bold" }] },
        { type: "text", text: " link", marks: [{ type: "italic" }, { type: "link", attrs: { href: "/a?b=1&c=2" } }] },
      ],
    },
  ],
};

test("rich text survives a trip through editable HTML", () => {
  const html = docToHtml(doc);
  expect(html).toBe('<h2>Title</h2><p>Plain &lt;b&gt; &amp; <strong>bold</strong><em><a href="/a?b=1&amp;c=2"> link</a></em></p>');
  const element = document.createElement("div");
  element.innerHTML = html;
  expect(elementToDoc(element)).toEqual(doc);
});

test("what a browser produces while editing is read as structure", () => {
  const element = document.createElement("div");
  element.innerHTML = "loose <b>text</b><div>second <i>line</i><br></div><h3>Small</h3>";
  expect(elementToDoc(element)).toEqual({
    type: "doc",
    content: [
      { type: "paragraph", content: [{ type: "text", text: "loose " }, { type: "text", text: "text", marks: [{ type: "bold" }] }] },
      { type: "paragraph", content: [{ type: "text", text: "second " }, { type: "text", text: "line", marks: [{ type: "italic" }] }] },
      { type: "heading", attrs: { level: 3 }, content: [{ type: "text", text: "Small" }] },
    ],
  });
});
