import { expect, test } from "bun:test";
import { htmlDoc } from "./html-doc";

const lines = (html: string) => htmlDoc(html, { keepLines: true })!.content.map((block) => (block.type === "paragraph" && block.content[0]?.type === "hardBreak" ? "blank" : "text"));

test("a stored text keeps the blank lines live's pre-wrap rich text draws between its paragraphs", () => {
  expect(lines("<p>One</p>\n    <br/>\n    <p>Two</p>\n")).toEqual(["text", "blank", "blank", "blank", "blank", "text", "blank"]);
  expect(lines("<p>One</p><p><br></p><p>Two</p>")).toEqual(["text", "blank", "text"]);
  expect(lines("<p>One</p><p>Two</p>")).toEqual(["text", "text"]);
  // White space before the first block draws nothing: live's parser drops it.
  expect(lines("\n    <p>One</p>")).toEqual(["text"]);
  expect(lines("\n<br/><p>One</p>")).toEqual(["blank", "text"]);
});

test("without keepLines the text is its paragraphs alone", () => {
  expect(htmlDoc("<p>One</p>\n<br/>\n<p>Two</p>")!.content).toHaveLength(2);
});
