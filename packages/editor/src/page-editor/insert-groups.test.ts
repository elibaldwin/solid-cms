import { defineConfig } from "@cms/core";
import { expect, test } from "vitest";
import { insertGroups } from "./insert-groups";

const def = (name: string, group?: string) => ({ name, mode: "static" as const, props: {}, slots: {}, impl: undefined, ...(group ? { group } : {}) });
const config = defineConfig({
  components: [def("Text", "Content"), def("Image", "Content"), def("Box", "Layout"), def("Chart"), def("Raw", "Builder"), def("Hidden", "Hidden in Builder")],
  editor: {
    insert: [
      { name: "Charts", components: ["Chart"] },
      { name: "Content", components: ["Image", "Text"] },
      { name: "Builder", folded: true },
    ],
  },
});

test("INSERT-1: the config's groups come first in its order, each in its listed order, then the other declared groups", () => {
  const names = ["Text", "Image", "Box", "Chart", "Raw", "Hidden"];
  expect(insertGroups(config, names)).toEqual([
    { name: "Charts", folded: false, items: ["Chart"] },
    { name: "Content", folded: false, items: ["Image", "Text"] },
    { name: "Builder", folded: true, items: ["Raw"] },
    { name: "Layout", folded: false, items: ["Box"] },
    { name: "Hidden in Builder", folded: false, items: ["Hidden"] },
  ]);
  // Only what may be added here: a group with none of it is left out.
  expect(insertGroups(config, ["Text", "Box"]).map((group) => group.name)).toEqual(["Content", "Layout"]);
});

test("INSERT-1: a group may list only components there are, each in one group", () => {
  expect(() => defineConfig({ components: [def("Text")], editor: { insert: [{ name: "Content", components: ["Txt"] }] } })).toThrow('Insert group "Content" lists unknown component "Txt".');
  expect(() => defineConfig({ components: [def("Text")], editor: { insert: [{ name: "A", components: ["Text"] }, { name: "B", components: ["Text"] }] } })).toThrow('Component "Text" is listed in two insert groups, "A" and "B".');
});
