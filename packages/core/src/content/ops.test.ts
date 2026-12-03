import { expect, test } from "bun:test";
import { defineConfig } from "../config/define";
import { page } from "../schema/config";
import { applyDefaults, f } from "../schema/fields";
import { comp } from "../test/fixture";
import type { Block } from "../schema/blocks";
import { allowedComponents, canPlace, canRemove } from "./constraints";
import { applyOp, cloneBlock, createBlock, locate, type EditableDoc, type Op } from "./ops";

const doc = (): EditableDoc => ({
  fields: { title: "Home" },
  blocks: [
    { id: "a", type: "Section", props: {}, slots: { children: [{ id: "b", type: "List", props: { items: [{ title: "one" }, { title: "two" }] } }] } },
    { id: "c", type: "Text", props: { body: "hi" } },
  ],
});
const ids = (blocks: Block[]): unknown[] => blocks.map((block) => (block.slots ? [block.id, ...Object.values(block.slots).map(ids)] : block.id));

test("an operation changes only its target, and its inverse restores the document", () => {
  const target = doc();
  const ops: Op[] = [
    { type: "setProp", block: "b", path: ["items", 0, "title"], value: "uno" },
    { type: "setProp", block: "c", path: ["size"], value: "l" },
    { type: "setField", path: ["title"], value: "Start" },
    { type: "insert", parent: "a", slot: "children", index: 0, block: { id: "n", type: "Text", props: { body: "new" } } },
    { type: "move", block: "c", parent: "a", slot: "children", index: 1 },
    { type: "remove", block: "b" },
    { type: "move", block: "n", parent: null, slot: "", index: 0 },
  ];
  const inverses = ops.map((op) => applyOp(target, op));
  expect(target.fields.title).toBe("Start");
  expect(ids(target.blocks)).toEqual(["n", ["a", ["c"]]]);
  expect(locate(target.blocks, "c")).toMatchObject({ parent: "a", slot: "children", index: 0 });

  for (const inverse of inverses.reverse()) applyOp(target, inverse);
  expect(target).toEqual(doc());
});

test("an operation on a missing block fails", () => {
  expect(() => applyOp(doc(), { type: "setProp", block: "zz", path: ["x"], value: 1 })).toThrow('No block "zz"');
});

const components = [
  comp("Text", { body: f.text({ required: true }), size: f.select(["s", "m"], { default: "m" }) }),
  comp("Hero", { title: f.text() }),
  comp("Section", {}, { children: {} }),
  comp("Grid", {}, { cells: { allow: ["Text"], min: 1, max: 2 } }),
  { ...comp("Card", { showPrice: f.boolean({ default: true }) }), version: 2, migrations: { 2: (props: Record<string, unknown>) => props } },
];
const config = defineConfig({ components, pages: [page("blogPage", { route: "/blog/:slug", allow: ["Text", "Section", "Grid"] })] });
const placement = { type: "blogPage" };
const tree = (): Block[] => [
  { id: "s", type: "Section", props: {}, slots: { children: [{ id: "g", type: "Grid", props: {}, slots: { cells: [{ id: "t1", type: "Text", props: {} }] } }] } },
];

test("MODEL-5: page types and slots decide which components may go where", () => {
  expect(allowedComponents(config, placement, tree(), null, "")).toEqual(["Text", "Section", "Grid"]);
  expect(allowedComponents(config, placement, tree(), "s", "children")).toEqual(["Text", "Hero", "Section", "Grid", "Card"]);
  expect(allowedComponents(config, placement, tree(), "g", "cells")).toEqual(["Text"]);
  expect(allowedComponents(config, placement, tree(), "g", "nope")).toEqual([]);

  expect(canPlace(config, placement, tree(), { parent: null, slot: "" }, "Hero")).toEqual({ ok: false, reason: "Hero is not allowed here." });
  expect(canPlace(config, placement, tree(), { parent: "g", slot: "cells" }, "Text")).toEqual({ ok: true });
  const full = tree();
  full[0]!.slots!.children![0]!.slots!.cells!.push({ id: "t2", type: "Text", props: {} });
  expect(canPlace(config, placement, full, { parent: "g", slot: "cells" }, "Text")).toEqual({ ok: false, reason: "Only 2 blocks are allowed here." });
  // Reordering inside a full slot is fine: the moving block doesn't count against the limit.
  expect(canPlace(config, placement, full, { parent: "g", slot: "cells" }, "Text", "t2")).toEqual({ ok: true });
  expect(canPlace(config, placement, tree(), { parent: "g", slot: "cells" }, "Section", "s")).toMatchObject({ ok: false });
  expect(canPlace(config, placement, tree(), { parent: "s", slot: "children" }, "Section", "s")).toEqual({ ok: false, reason: "A block can't be moved inside itself." });

  expect(canRemove(config, tree(), "t1")).toEqual({ ok: false, reason: "This slot needs at least 1." });
  expect(canRemove(config, tree(), "g")).toEqual({ ok: true });
});

test("new blocks carry their defaults and component version; copies get fresh ids", () => {
  expect(createBlock(config, "Text", "n1")).toEqual({ id: "n1", type: "Text", props: { body: "", size: "m" } });
  expect(createBlock(config, "Card", "n2")).toEqual({ id: "n2", type: "Card", props: { showPrice: true }, v: 2 });
  let next = 0;
  const copy = cloneBlock(tree()[0]!, () => `copy${next++}`);
  expect(ids([copy])).toEqual([["copy0", [["copy1", ["copy2"]]]]]);
  expect(copy.slots?.children?.[0]?.type).toBe("Grid");
});

test("DEF-1: a new block starts with a field's starting value, while a stored block without it is drawn by its default", () => {
  const props = {
    title: f.text({ initial: "Sign up", default: "Our data" }),
    note: f.text({ initial: "Read more" }),
    link: f.object({ size: f.select(["Small", "Large"], { initial: "Small", default: "Large" }) }, { required: true }),
  };
  const withStart = defineConfig({ components: [comp("Ask", props)], pages: [page("p", { route: "/*path", allow: ["Ask"] })] });
  expect(createBlock(withStart, "Ask", "n1").props).toEqual({ title: "Sign up", note: "Read more", link: { size: "Small" } });
  expect(applyDefaults(props, {})).toEqual({ title: "Our data" });
  expect(applyDefaults(props, { link: {} })).toEqual({ title: "Our data", link: { size: "Large" } });
});
