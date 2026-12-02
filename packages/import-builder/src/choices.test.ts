import { defineConfig, f, type } from "@cms/core";
import { expect, test } from "bun:test";
import { urlPathOf } from "./builder";
import { transformEntry, type TransformContext } from "./transform";

const category = type("category", { name: f.text(), tags: f.array(f.text()) });
const article = type("article", {
  category: f.ref(category, { select: { tags: true } }),
  audience: f.multiSelect(["press-and-media", "tech-and-ai", "gov-partners", "educators"]),
  tags: f.multiSelectFrom({ refs: ["category"], field: "tags", slug: true }),
  tone: f.select(["calm", "loud"]),
});
const config = defineConfig({ types: [category, article] });
const run = (data: Record<string, unknown>, more: Partial<TransformContext> = {}) => {
  const notes: { key: string; kind: string }[] = [];
  const ctx = { config, mapping: { models: { article: "article" }, renamed: {} }, available: () => true, exists: () => true, assets: new Set(), palette: new Map(), dangling: "null", inlineAssets: false, notes: { add: (key: string, kind: string) => notes.push({ key, kind }) }, ...more } as unknown as TransformContext;
  return { data: transformEntry({ name: "article" } as never, { id: "a1", data } as never, ctx)!.entry.data, notes };
};

test("INPUT-2: a multi-select takes a list, one value, or several in one string, in the list's order", () => {
  expect(run({ audience: "gov-partners" }).data.audience).toEqual(["gov-partners"]);
  expect(run({ audience: "tech-and-ai, gov-partners" }).data.audience).toEqual(["tech-and-ai", "gov-partners"]);
  expect(run({ audience: ["educators", "press-and-media"] }).data.audience).toEqual(["press-and-media", "educators"]);
});

test("INPUT-2: a value that isn't on the list is kept and reported, not dropped", () => {
  const { data, notes } = run({ audience: ["educators", "parents"] });
  expect(data.audience).toEqual(["educators", "parents"]);
  expect(notes).toContainEqual({ key: "value.not-a-choice-kept", kind: "legacy" });
});

test("INPUT-1: choices from other fields' entries are kept as stored, whatever those entries hold now", () => {
  const { data, notes } = run({ tags: ["crime-rate", "retired-tag"] });
  expect(data.tags).toEqual(["crime-rate", "retired-tag"]);
  expect(notes.map((note) => note.key)).not.toContain("value.not-a-choice-kept");
});

test("AUDIT-3: a stored value outside a select's choices is kept and reported, never dropped", () => {
  expect(run({ tone: "calm" })).toEqual({ data: { tone: "calm" }, notes: [] });
  const { data, notes } = run({ tone: "whisper" });
  expect(data.tone).toBe("whisper");
  expect(notes).toContainEqual({ key: "value.not-a-choice-kept", kind: "legacy" });
});

test("AUDIT-3: a choice the site has renamed is stored by its new name, once, and only where the old one isn't a choice", () => {
  const renamedValues = { "old-tone": "loud", "press": "press-and-media", "calm": "loud", "older": "gone" };
  const { data, notes } = run({ tone: "old-tone", audience: ["press", "press-and-media", "educators"] }, { renamedValues });
  expect(data).toMatchObject({ tone: "loud", audience: ["press-and-media", "educators"] });
  expect(notes).toContainEqual({ key: "value.renamed", kind: "folded" });
  expect(run({ tone: "calm" }, { renamedValues }).data.tone).toBe("calm");
  expect(run({ tone: "older" }, { renamedValues }).data.tone).toBe("older");
});

test("AUDIT-5: an address target given as a list is read, its first address the page's", () => {
  const entry = (value: unknown) => ({ id: "p1", query: [{ property: "urlPath", operator: "is", value }] });
  expect(urlPathOf(entry("/about") as never)).toBe("/about");
  expect(urlPathOf(entry(["/about", "/about-us"]) as never)).toBe("/about");
  expect(urlPathOf(entry([]) as never)).toBeUndefined();
});
