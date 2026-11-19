import { expect, test } from "bun:test";
import { applyOp, type EditableDoc, type Op } from "./ops";

const doc = (): EditableDoc => ({
  fields: { title: "Home" },
  blocks: [
    { id: "a", type: "Section", props: {}, slots: { children: [{ id: "b", type: "List", props: { items: [{ title: "one" }] } }] } },
    { id: "c", type: "Text", props: { body: "hi" } },
  ],
});

test("an operation changes only its target, and its inverse restores the document", () => {
  const target = doc();
  const ops: Op[] = [
    { type: "setProp", block: "b", path: ["items", 0, "title"], value: "uno" },
    { type: "setProp", block: "c", path: ["size"], value: "l" },
    { type: "setField", path: ["title"], value: "Start" },
  ];
  const inverses = ops.map((op) => applyOp(target, op));
  expect(target.fields.title).toBe("Start");
  expect(target.blocks[0]?.slots?.children?.[0]?.props).toEqual({ items: [{ title: "uno" }] });
  expect(target.blocks[1]?.props).toEqual({ body: "hi", size: "l" });

  for (const inverse of inverses.reverse()) applyOp(target, inverse);
  expect(target).toEqual(doc());
});

test("an operation on a missing block fails", () => {
  expect(() => applyOp(doc(), { type: "setProp", block: "zz", path: ["x"], value: 1 })).toThrow('No block "zz"');
});
