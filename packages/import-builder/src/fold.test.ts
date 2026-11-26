import { defineConfig, f } from "@cms/core";
import { expect, test } from "bun:test";
import { fieldGroupCandidates } from "./analyze";
import { fillBlocks, transformEntry, type TransformContext } from "./transform";
import { firstPropOf, withoutBlocks } from "./transform";

const config = defineConfig({
  types: [{ name: "basic", fields: { title: f.text(), seoTitle: f.text(), seoDescription: f.text(), seoNoindex: f.boolean({ default: false }), seoJsonLd: f.array(f.json()) } } as never],
});
const fold = {
  basic: {
    fields: {
      seoTitle: { from: ["seoMetadata.title", "browserTitle"] },
      seoDescription: { from: ["seoMetadata.description", "shareDescription"] },
      seoNoindex: { from: ["indexable"], not: true },
      seoJsonLd: { from: ["seoMetadata.ldSchema"], each: "ldSchemaItem" },
    },
    counted: ["seoMetadata.openGraph.title", "seoMetadata.twitter.title"],
  },
};
const run = (data: Record<string, unknown>, fieldGroups: string[] = []) => {
  const notes: { key: string; sample: string }[] = [];
  const ctx = { config, mapping: { models: { basic: "basic" }, renamed: {} }, available: () => true, exists: () => true, assets: new Set(), palette: new Map(), dangling: "null", inlineAssets: false, notes: { add: (key: string, _kind: string, _about: string, sample: string) => notes.push({ key, sample }) }, fold, fieldGroups } as unknown as TransformContext;
  return { done: transformEntry({ name: "basic" } as never, { id: "p1", data } as never, ctx), notes };
};

test("SEO-3: an object's fields and a switch's opposite fill the plugin's fields, and a value no field keeps is counted", () => {
  const { done, notes } = run({ title: "Tides", indexable: false, seoMetadata: { title: "Tide tables", ldSchema: [{ ldSchemaItem: { "@type": "Dataset" } }], openGraph: { title: "Shared" } } });
  expect(done!.entry.data).toMatchObject({ seoTitle: "Tide tables", seoNoindex: true, seoJsonLd: [{ "@type": "Dataset" }] });
  expect(notes.map((note) => note.key)).toContain("fold.counted.basic.seoMetadata.openGraph.title");
  expect(notes.map((note) => note.key)).not.toContain("field.dropped.basic.seoMetadata");
});

test("SEO-4: a duplicate fills a field only where the first source is empty, and a page whose two values differ is listed", () => {
  expect(run({ shareDescription: "From the share field." }).done!.entry.data.seoDescription).toBe("From the share field.");
  const { done, notes } = run({ seoMetadata: { description: "The SEO one." }, shareDescription: "Another." });
  expect(done!.entry.data.seoDescription).toBe("The SEO one.");
  expect(notes.find((note) => note.key === "fold.differs.basic.seoDescription.shareDescription")?.sample).toContain("p1");
  expect(run({ seoMetadata: { description: "Same." }, shareDescription: "Same." }).notes.map((note) => note.key)).toContain("fold.same.basic.seoDescription.shareDescription");
  // A page left indexable isn't counted with the hidden ones, but its value is said, so the round trip finds it carried.
  const shown = run({ indexable: true }).notes;
  expect(shown.filter((note) => note.key.startsWith("fold.basic.seoNoindex"))).toEqual([]);
  expect(shown.find((note) => note.key === "fold.default.basic.seoNoindex.indexable")).toMatchObject({ sample: "p1" });
});

test("SEO-1: an entry of a model that is only a field group isn't loaded, and is said", () => {
  const { done, notes } = run({ title: "x" }, ["basic"]);
  expect(done).toBeUndefined();
  expect(notes[0]!.key).toBe("model.field-group.basic");
});

test("SEO-1: an empty model whose fields are an object's on other models is reported as a candidate field group", () => {
  const seo = { id: "s", name: "seo-metadata", kind: "data", fields: [{ name: "title", type: "text" }, { name: "image", type: "file" }] };
  const page = { id: "p", name: "page", kind: "page", fields: [{ name: "seoMetadata", type: "object", subFields: [{ name: "title", type: "text" }, { name: "image", type: "file" }, { name: "canonicalUrl", type: "text" }] }] };
  const other = { id: "o", name: "empty", kind: "data", fields: [{ name: "colour", type: "text" }] };
  expect(fieldGroupCandidates([seo, page, other], (name) => (name === "page" ? 3 : 0))).toEqual([{ model: "seo-metadata", foundOn: ["page.seoMetadata"] }]);
});

test("DUR-1: a block's empty prop is filled by the app, in slots too, a stored one is left, and each filled prop is said", () => {
  const notes: { key: string; sample: string }[] = [];
  const fill = { Clip: (values: Readonly<Record<string, unknown>>) => (values.length ? undefined : { props: { ...values, length: "9:33" }, filled: ["length"] }) };
  const blocks = [
    { id: "a", type: "Clip", props: {} },
    { id: "b", type: "Clip", props: { length: "1:00" } },
    { id: "c", type: "Box", props: {}, slots: { children: [{ id: "d", type: "Clip", props: {} }] } },
  ];
  fillBlocks(blocks, fill, (component, path) => notes.push({ key: `filled.${component}.${path}`, sample: component }));
  expect(blocks.map((block) => block.props)).toEqual([{ length: "9:33" }, { length: "1:00" }, {}]);
  expect((blocks[2]!.slots!.children[0] as { props: unknown }).props).toEqual({ length: "9:33" });
  expect(notes.map((note) => note.key)).toEqual(["filled.Clip.length", "filled.Clip.length"]);
});

test("GRID-6: a field taken from one of several components, or which one it is, and the block left out and said", () => {
  const blocks = [{ id: "box", type: "Box", props: {}, slots: { children: [{ id: "t", type: "AnyPickerTitle", props: { pageBanner: { pageBannerTheme: "BLUE" }, pickerType: "Visa" }, styles: { "": { position: { raw: "relative" } } } }, { id: "s", type: "Spacer", props: {} }] } }];
  expect(firstPropOf(blocks, ["AgencyPickerTitle", "AnyPickerTitle"], "pageBanner")).toEqual({ pageBannerTheme: "BLUE" });
  expect(firstPropOf(blocks, ["AgencyPickerTitle", "AnyPickerTitle"], "$component")).toBe("AnyPickerTitle");
  const said: string[] = [];
  expect(withoutBlocks(blocks, new Set(["AgencyPickerTitle", "AnyPickerTitle"]), (component, styled) => said.push(`${component}${styled ? " styled" : ""}`))).toEqual([{ id: "box", type: "Box", props: {}, slots: { children: [{ id: "s", type: "Spacer", props: {} }] } }]);
  expect(said).toEqual(["AnyPickerTitle styled"]);
});
