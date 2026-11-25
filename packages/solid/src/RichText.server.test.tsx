import { renderToString } from "@solidjs/web";
import { expect, test } from "vitest";
import { RichText } from "./RichText";

test("RT-6: an indented paragraph or heading says how far, for the site's stylesheet; the others are as they were", () => {
  const html = renderToString(() => (
    <RichText
      doc={{
        content: [
          { type: "paragraph", attrs: { indent: 2 }, content: [{ type: "text", text: "In two" }] },
          { type: "heading", attrs: { level: 3, indent: 1 }, content: [{ type: "text", text: "In one" }] },
          { type: "paragraph", content: [{ type: "text", text: "Flush" }] },
        ],
      }}
    />
  )).replace(/<!--.*?-->/g, "");
  expect(html).toMatch(/<p data-indent="2" style="--cms-indent: ?2;?">In two<\/p>/);
  expect(html).toMatch(/<h3 data-indent="1" style="--cms-indent: ?1;?">In one<\/h3>/);
  expect(html).toContain("<p>Flush</p>");
});

test("a link's text color is drawn on the link itself, as Quill writes it, and only once", () => {
  const html = renderToString(() => (
    <RichText
      doc={{
        content: [
          {
            type: "paragraph",
            content: [
              { type: "text", text: "the ", marks: [{ type: "textColor", attrs: { token: "palette.grey.700" } }] },
              { type: "text", text: "OMB", marks: [{ type: "link", attrs: { href: "/omb" } }, { type: "bold" }, { type: "textColor", attrs: { token: "palette.grey.700" } }] },
            ],
          },
        ],
      }}
    />
  )).replace(/<!--.*?-->/g, "");
  expect(html).toMatch(/<a href="\/omb" style="color: ?var\(--palette-grey-700\);?"><strong>OMB<\/strong><\/a>/);
  expect(html).toMatch(/<span style="color: ?var\(--palette-grey-700\);?">the <\/span>/);
});

test("an annotation marks the first place its words appear, and its note follows the text, closed; words that aren't there place nothing", () => {
  const note = { content: [{ type: "paragraph", content: [{ type: "text", text: "Schools that take part." }] }] };
  const html = renderToString(() => (
    <div>
      <RichText
        doc={{ content: [{ type: "paragraph", content: [{ type: "text", text: "All participating schools, and participating schools again." }] }] }}
        annotations={[{ target: "participating schools", content: note }, { target: "not in the text", content: note }]}
      />
    </div>
  )).replace(/<!--.*?-->/g, "");
  const id = /popovertarget="([^"]+)"/.exec(html)?.[1];
  expect(id).toMatch(/-annotation-0$/);
  expect(html).toContain(`<p>All <label class="cms-annotation" for="${id}-open"><span class="cms-annotation-text">participating schools</span><button type="button" id="${id}-open" class="cms-annotation-open" popovertarget="${id}" aria-haspopup="dialog"></button></label>, and participating schools again.</p>`);
  expect(html).toContain(`<div id="${id}" class="cms-annotation-note" popover="auto" role="dialog" aria-label="participating schools">`);
  expect(html).toContain("<p>Schools that take part.</p>");
  expect(html).not.toContain("-annotation-1");
});
