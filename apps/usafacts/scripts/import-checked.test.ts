import { expect, test } from "bun:test";
import { extractExternal, fieldsOf, fixedOf, isImageField, itemOf, type AnyField, type FieldMap } from "@cms/core";
import config from "../cms.config";
import importConfig from "../import.config";
import { featuredTarget, isDrawable } from "../src/blocks/charts/featured";
import { highlightWords } from "../src/blocks/cards/basic-card/highlight";

/** Every field of every type and component, nested ones too, by its owner and dotted path. */
function* everyField(): Generator<[string, AnyField, string]> {
  const walk = function* (owner: string, fields: FieldMap, prefix: string): Generator<[string, AnyField, string]> {
    for (const [name, field] of Object.entries(fields)) {
      yield [`${owner}.${prefix}${name}`, field, name];
      const inner = fieldsOf(field) ?? (itemOf(field) ? fieldsOf(itemOf(field)!) : undefined);
      if (inner) yield* walk(owner, inner, `${prefix}${name}.`);
    }
  };
  for (const [name, type] of config.types) yield* walk(name, type.fields, "");
  for (const [name, component] of config.components) yield* walk(name, component.props as FieldMap, "");
}
type Seen = AnyField & { choices?: readonly string[]; options?: { label?: string; group?: string } };
const field = (owner: string, path: string) => [...everyField()].find(([at]) => at === `${owner}.${path}`)?.[1] as Seen | undefined;

test("LEGACY-4: no model or component of usafacts has a Legacy group or a legacy field", () => {
  const legacy = [...everyField()].filter(([, each, name]) => name === "legacy" || (each as Seen).options?.group === "Legacy").map(([at]) => at);
  expect(legacy).toEqual([]);
  expect("keep" in importConfig).toBe(false);
});

test("AUDIT-3: the hand-kept schema's inputs with Builder's choices are choice fields, a stored value outside them a choice of its own", () => {
  expect(field("Breadcrumb", "separatorType")).toMatchObject({ kind: "select", choices: ["dot", "line"] });
  expect(field("article-page", "variant")).toMatchObject({ kind: "select", choices: ["standard", "wide"] });
  expect(field("HowWeCanHelp", "groups.cards.numberColor")?.kind).toBe("select");
  // Magenta 500 is on 7 of BasicCard's 18 blocks, and live draws it.
  expect(field("BasicCard", "numberColor")?.choices).toContain("Magenta 500");
});

test("LOCK-2: the Pyrite ids are set once, and a category's filter slugs and the values Builder hides are the site's", () => {
  for (const owner of ["agency", "source", "dataset"]) {
    expect(fixedOf(field(owner, "pyriteId")!)).toBe("once");
    expect(field(owner, "pyriteId")?.options?.label).toBe("Pyrite ID");
  }
  for (const [owner, path] of [["category", "indexPageFilterSlugs"], ["answer-page", "titleHtml"], ["article-page", "isMigrated"], ["explanser-page", "agencyJson"]] as const) expect([owner, path, fixedOf(field(owner, path)!)]).toEqual([owner, path, "system"]);
  // Nothing else is fixed.
  const fixed = [...everyField()].filter(([, each]) => fixedOf(each)).map(([at]) => at);
  expect(fixed).toHaveLength(7);
});

test("THUMB-3: an article's share image is read from its SEO metadata, else from its Builder image, which it keeps", () => {
  const article = importConfig.fold?.["article-page"];
  expect(article?.fields.seoImage?.from).toEqual(["seoMetadata.image", "image"]);
  expect(isImageField(field("article-page", "image")!)).toBe(true);
});

test("AUDIT-4: Builder's default page model is discarded by the import, and isn't a type here", () => {
  expect(config.types.has("page")).toBe(false);
  expect(Object.keys(importConfig.discard)).toContain("page");
});

test("LEGACY-2: what this site reads of the kept values is a real field, with a label and what it is for", () => {
  expect(isImageField(field("Chart wrapper", "shareImage")!)).toBe(true);
  expect(field("Chart wrapper", "chartDefinition")).toMatchObject({ kind: "object", options: { label: "What the chart is" } });
  expect(field("PhotoBanner", "showJumpLink")).toMatchObject({ kind: "boolean", options: { group: "Jump button" } });
  expect(field("PhotoBanner", "jumpLinkAnchorId")).toMatchObject({ kind: "text", options: { group: "Jump button" } });
  expect(field("WaveyContainer", "color")).toMatchObject({ kind: "select", choices: ["Grey", "Yellow"] });
  expect(field("RelatedPagesBrandArticles", "background")).toMatchObject({ kind: "select", choices: ["Grey", "White"] });
  expect(field("explanser-page", "pickerJson")).toMatchObject({ kind: "json", options: { group: "Picker" } });
  expect(field("guide-page", "highlightColor")?.kind).toBe("ref");
  expect(isImageField(field("guide-page", "thumbnail")!)).toBe(true);
  expect(field("tag-index-page", "title")).toMatchObject({ kind: "text", options: { label: "Title" } });
});

test("LEGACY-3: a highlighted card marks the first place its highlighted words appear in the description, once, and leaves words marked already", () => {
  const doc = (...content: unknown[]) => ({ content: [{ type: "paragraph", content }] }) as never;
  const marked = highlightWords(doc({ type: "text", text: "The bay has three coves and three more" }), "three coves");
  expect((marked as { content: { content: unknown[] }[] }).content[0]!.content).toEqual([
    { type: "text", text: "The bay has " },
    { type: "text", text: "three coves", marks: [{ type: "highlight", attrs: { token: "highlight.default" } }] },
    { type: "text", text: " and three more" },
  ]);
  const already = doc({ type: "text", text: "the tide is high", marks: [{ type: "highlight", attrs: { token: "highlight.default" } }] });
  expect(highlightWords(already, "the tide is high")).toEqual(already);
  expect(highlightWords(already, "  ")).toBe(already);
});

test("LEGACY-3: a featured visualization leads to the page it picked when it has no destination, is named for it last, and draws a picked chart that has what its kind needs (IMP-9)", () => {
  const page = { path: "/articles/harbor-depths", title: "Which harbor is deepest?" };
  expect(featuredTarget({ page })).toEqual({ href: "/articles/harbor-depths", named: "Which harbor is deepest?" });
  expect(featuredTarget({ url: "/elsewhere", accessibleLabel: "Depth by harbor", page })).toMatchObject({ href: "/elsewhere", named: "Depth by harbor" });
  const chart = { kind: "datawrapper", title: "Depths in meters", embedScript: '<iframe src="https://datawrapper.dwcdn.net/AbC12/1/"></iframe>' };
  expect(featuredTarget({ page, chart })).toEqual({ href: "/articles/harbor-depths", named: "Depths in meters" });
  expect(featuredTarget({})).toEqual({ href: undefined, named: undefined });
  expect([chart, { kind: "flourish", id: 1 }, { kind: "flourish", json: {} }, { kind: "flourish", remoteJsonUrl: "/chart.json" }, { kind: "flourish-embed", flourishId: "1" }].map(isDrawable)).toEqual([true, true, true, true, true]);
  expect([undefined, { kind: "flourish" }, { kind: "flourish", id: "1" }, { kind: "flourish-embed" }, { kind: "datawrapper" }, { kind: "image" }].map(isDrawable)).toEqual([false, false, false, false, false, false]);
});

test("IMP-9: a featured visualization's Flourish chart by data address is read on the server, as an answer page's chart is", () => {
  const remote = "https://staticweb.usafacts.org/flourish/invented-harbor-depths.json";
  const blocks = [{ id: "featured", type: "FeaturedVisualization", props: { chart: { kind: "flourish", title: "Depths", remoteJsonUrl: remote, sourceBlockId: "b1" } } }];
  expect(extractExternal(config, "basic-page", { blocks })).toEqual([expect.objectContaining({ source: "flourish", id: remote })]);
});
