import { expect, test } from "bun:test";
import { defineConfig } from "../config/define";
import { f, isShown } from "./fields";
import { type } from "./types";
import { validateEntry } from "../content/validate";

// MODEL-6 (UI-8): a field shown only under a condition on another field, and asked for only when it is shown.
const link = type("promo", {
  kind: f.select(["page", "external", "none"], { default: "none" }),
  url: f.text({ required: true, showIf: { field: "kind", equals: "external" }, group: "Where it goes" }),
  note: f.text({ showIf: { field: "kind", in: ["page", "external"] } }),
  caption: f.text({ required: true, showIf: { field: "note", set: true } }),
});
const config = defineConfig({ types: [link], pages: [], components: [] });

test("MODEL-6: showIf decides when a field is shown, and a hidden field is never required", () => {
  expect(isShown(link.fields.url.options.showIf, { kind: "external" })).toBe(true);
  expect(isShown(link.fields.url.options.showIf, { kind: "page" })).toBe(false);
  expect(isShown(link.fields.note.options.showIf, { kind: "page" })).toBe(true);
  expect(isShown(link.fields.caption.options.showIf, { note: "" })).toBe(false);
  expect(isShown(link.fields.caption.options.showIf, { note: "Read more" })).toBe(true);
  expect(link.fields.url.options.group).toBe("Where it goes");

  // Hidden, so not asked for.
  expect(validateEntry(config, "promo", { kind: "none" })).toEqual([]);
  // Shown, so asked for.
  expect(validateEntry(config, "promo", { kind: "external" })).toEqual([{ path: "url", message: "is required" }]);
  expect(validateEntry(config, "promo", { kind: "page", note: "Read more" })).toEqual([{ path: "caption", message: "is required" }]);
  // A hidden field's value is kept, and still has to be the right kind of value.
  expect(validateEntry(config, "promo", { kind: "page", url: "https://example.com" })).toEqual([]);
  expect(validateEntry(config, "promo", { kind: "page", url: 4 })).toEqual([{ path: "url", message: "must be text" }]);
});
