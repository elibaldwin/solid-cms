import { expect, test } from "bun:test";
import { defineConfig } from "../config/define";
import { page } from "./config";
import { f } from "./fields";
import { holdsMarkup, labelField, plainText, summaryOf } from "./summary";
import { assetType, type } from "./types";

const answer = page("answer", { route: "/answers/*path", allow: [], fields: { title: f.text(), titleHtml: f.text() }, summary: { label: "title", detail: "path" } });
const story = page("story", { route: "/*path", allow: [], fields: { titleHtml: f.text(), title: f.text() } });
const dataset = type("dataset", { pyriteId: f.text(), name: f.text(), notes: f.text() }, { summary: { label: "name", detail: "pyriteId" } });
const plain = type("plain", { code: f.text(), name: f.text(), url: f.text(), notes: f.text() });

test("CHOOSE-4: a type says which field names its entries and which gives the second line", () => {
  expect(summaryOf(answer, { title: "How many?", titleHtml: "<b>How</b> many?", path: "/answers/how-many" })).toEqual({ label: "How many?", detail: "/answers/how-many" });
  expect(summaryOf(dataset, { pyriteId: "p-1", name: "Census", notes: "Every ten years" })).toEqual({ label: "Census", detail: "p-1" });
  expect(labelField(dataset)).toBe("name");
  // Left to itself: a page by its title and address, anything else by its name and next text, never a web address.
  expect(summaryOf(story, { titleHtml: "<i>Hi</i>", title: "Hi", path: "/hi" })).toEqual({ label: "Hi", detail: "/hi" });
  expect(summaryOf(plain, { code: "A1", name: "Alpha", url: "https://example.com", notes: "First" })).toEqual({ label: "Alpha", detail: "A1" });
  expect(labelField(plain)).toBe("name");
  expect(summaryOf(plain, {})).toEqual({ label: "Untitled" });
  expect(summaryOf(assetType, { url: "/a.png", filename: "a.png" })).toEqual({ label: "a.png" });
});

test("CHOOSE-4: a field that holds markup is never shown as text", () => {
  const marked = type("marked", { heading: f.text(), body: f.text() }, { summary: { label: "heading", detail: "body" } });
  expect(summaryOf(marked, { heading: "<p>Rates &amp; <em>prices</em></p>", body: "<span>Since&nbsp;2020</span>" })).toEqual({ label: "Rates & prices", detail: "Since 2020" });
  // Undeclared, a value with markup is passed over for the next.
  const loose = type("loose", { intro: f.text(), name: f.text() });
  expect(summaryOf(loose, { intro: "<p>Hello</p>", name: "Plain" })).toEqual({ label: "Plain" });
  expect(holdsMarkup("a < b")).toBe(false);
  expect(plainText("a < b")).toBe("a < b");
});

test("CHOOSE-4: a summary field is a text field the type has", () => {
  expect(() => defineConfig({ types: [type("thing", { name: f.text() }, { summary: { label: "title" } })] })).toThrow(/names its entries' label by field "title", which it doesn't have/);
  expect(() => defineConfig({ types: [type("thing", { name: f.text(), size: f.number() }, { summary: { label: "name", detail: "size" } })] })).toThrow(/which isn't a text field/);
});

test("SCHED-8: a title that mentions <tags> is text, and a title with markup still names the entry, as its words", () => {
  const basic = page("basic", { route: "/*path", allow: [], fields: { title: f.text() } });
  expect(summaryOf(basic, { title: "QA page: “quotes” & <tags>", path: "/qa" })).toEqual({ label: "QA page: “quotes” & <tags>", detail: "/qa" });
  expect(holdsMarkup("Use <tags> & <b>bold</b>")).toBe(true);
  expect(summaryOf(basic, { title: "<em>Rates</em> rise", path: "/rates" })).toEqual({ label: "Rates rise", detail: "/rates" });
});
