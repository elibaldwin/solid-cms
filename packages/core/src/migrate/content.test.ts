import { expect, test } from "bun:test";
import type { Block } from "../schema/blocks";
import { ConfigError } from "../schema/config";
import { defineConfig } from "../config/define";
import { f } from "../schema/fields";
import { comp } from "../test/fixture";
import { migrateBlocks } from "./content";

const tree = (): Block[] => [
  { id: "a", type: "Old", props: { text: "kept" } },
  { id: "b", type: "Box", props: {}, slots: { children: [{ id: "c", type: "Gone", props: {} }, { id: "d", type: "Legacy", props: { label: "L" } }] } },
  { id: "e", type: "Mystery", props: {} },
];

test("MIGRATE-4: removed components follow their declared strategy, and undeclared ones are left for check to report", () => {
  const config = defineConfig({
    components: [
      { ...comp("New", { text: f.text() }), renamedFrom: ["Old"] },
      comp("Box", {}, { children: {} }),
      comp("Text", { body: f.text() }),
    ],
    removedComponents: { Gone: "remove", Legacy: (block) => ({ id: block.id, type: "Text", props: { body: block.props.label } }) },
  });
  expect(migrateBlocks(config, tree())).toEqual([
    { id: "a", type: "New", props: { text: "kept" } },
    { id: "b", type: "Box", props: {}, slots: { children: [{ id: "d", type: "Text", props: { body: "L" } }] } },
    { id: "e", type: "Mystery", props: {} },
  ]);
});

test("a component version without a migration to it is rejected when the config loads", () => {
  expect(() => defineConfig({ components: [{ ...comp("Card", {}), version: 3, migrations: { 2: (props) => props } }] })).toThrow(ConfigError);
});

test("a block's variant and anchor survive a content migration, renamed and upgraded or not", () => {
  const config = defineConfig({ components: [{ ...comp("New", { text: f.text() }), renamedFrom: ["Old"], version: 2, migrations: { 2: (values) => ({ ...values, text: `${String(values.text)}!` }) } }, comp("Box", {}, { children: {} })] });
  const blocks: Block[] = [{ id: "a", type: "Old", props: { text: "kept" }, variant: "loud", anchor: "intro" }, { id: "b", type: "Box", props: {}, anchor: "more", slots: { children: [{ id: "c", type: "New", props: { text: "x" }, variant: "quiet", v: 2 }] } }];
  expect(migrateBlocks(config, blocks)).toEqual([
    { id: "a", type: "New", props: { text: "kept!" }, variant: "loud", anchor: "intro", v: 2 },
    { id: "b", type: "Box", props: {}, anchor: "more", slots: { children: [{ id: "c", type: "New", props: { text: "x" }, variant: "quiet", v: 2 }] } },
  ]);
});

test("a token alias also renames the tokens rich text marks name", () => {
  const config = defineConfig({
    components: [comp("Text", { body: f.richText({ colors: "color" }) })],
    tokens: { color: { brand: { $value: "#00f" }, ink: { $value: "#111" } } },
    tokenAliases: { "color.old": "color.brand" },
  });
  const text = (token: string) => ({ type: "text", text: "Hi", marks: [{ type: "bold" }, { type: "textColor", attrs: { token } }] });
  const doc = (token: string) => ({ type: "doc", content: [{ type: "paragraph", content: [text(token), { type: "text", text: "plain" }] }] });
  expect(migrateBlocks(config, [{ id: "a", type: "Text", props: { body: doc("color.old") } }])).toEqual([{ id: "a", type: "Text", props: { body: doc("color.brand") } }]);
  expect(migrateBlocks(config, [{ id: "b", type: "Text", props: { body: doc("color.ink") } }])).toEqual([{ id: "b", type: "Text", props: { body: doc("color.ink") } }]);
});
