import { expect, test } from "bun:test";
import type { Block } from "../content/blocks";
import { ConfigError, defineConfig } from "../schema/config";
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
