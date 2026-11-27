import { defineConfig, f, type } from "@cms/core";
import { expect, test } from "bun:test";
import { transformEntry, type TransformContext } from "./transform";

const category = type("category", { name: f.text(), tags: f.array(f.text()) });
const article = type("article", {
  category: f.ref(category, { select: { tags: true } }),
  audience: f.multiSelect(["press-and-media", "tech-and-ai", "gov-partners", "educators"]),
  tags: f.multiSelectFrom({ refs: ["category"], field: "tags", slug: true }),
});
const config = defineConfig({ types: [category, article] });
const run = (data: Record<string, unknown>) => {
  const notes: { key: string; kind: string }[] = [];
  const ctx = { config, mapping: { models: { article: "article" }, renamed: {} }, available: () => true, exists: () => true, assets: new Set(), palette: new Map(), dangling: "null", inlineAssets: false, notes: { add: (key: string, kind: string) => notes.push({ key, kind }) } } as unknown as TransformContext;
  return { data: transformEntry({ name: "article" } as never, { id: "a1", data } as never, ctx)!.entry.data, notes };
};

test("FIELD-2: a multi-select takes a list, one value, or several in one string, in the list's order", () => {
  expect(run({ audience: "gov-partners" }).data.audience).toEqual(["gov-partners"]);
  expect(run({ audience: "tech-and-ai, gov-partners" }).data.audience).toEqual(["tech-and-ai", "gov-partners"]);
  expect(run({ audience: ["educators", "press-and-media"] }).data.audience).toEqual(["press-and-media", "educators"]);
});

test("FIELD-2: a value that isn't on the list is kept and reported, not dropped", () => {
  const { data, notes } = run({ audience: ["educators", "parents"] });
  expect(data.audience).toEqual(["educators", "parents"]);
  expect(notes).toContainEqual({ key: "value.not-a-choice-kept", kind: "legacy" });
});

test("FIELD-1: choices from other fields' entries are kept as stored, whatever those entries hold now", () => {
  const { data, notes } = run({ tags: ["crime-rate", "retired-tag"] });
  expect(data.tags).toEqual(["crime-rate", "retired-tag"]);
  expect(notes.map((note) => note.key)).not.toContain("value.not-a-choice-kept");
});
