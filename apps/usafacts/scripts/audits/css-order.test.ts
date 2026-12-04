import { describe, expect, test } from "bun:test";
import { canBothHold, compareSheets, longhands, parseSheet, specificity } from "./css-order";

describe("CSSMOVE-1: the order check", () => {
  test("specificity counts ids, classes and types, :where() as nothing and :is(), :not(), :has() as their most specific argument", () => {
    expect(specificity(".a")).toEqual([0, 1, 0]);
    expect(specificity("#x .a > p::before")).toEqual([1, 1, 2]);
    expect(specificity(".a:hover [data-x='1']")).toEqual([0, 3, 0]);
    expect(specificity(":where(.a .b) .c")).toEqual([0, 1, 0]);
    expect(specificity(".a:is(.b, #c)")).toEqual([1, 1, 0]);
    expect(specificity(".a:not(.b):has(> p)")).toEqual([0, 2, 1]);
    expect(specificity(".md\\:display-4")).toEqual([0, 1, 0]);
  });

  test("a shorthand counts as each longhand it sets, and a logical side as the physical one", () => {
    expect(longhands("margin")).toContain("margin-top");
    expect(longhands("padding-inline")).toEqual(["padding-left", "padding-right"]);
    expect(longhands("border-radius")).toContain("border-top-left-radius");
    expect(longhands("--uf-gap")).toEqual(["--uf-gap"]);
    expect(longhands("color")).toEqual(["color"]);
  });

  test("conditions can both hold unless their widths or a feature's value rule each other out", () => {
    expect(canBothHold(["@media (min-width:48rem)"], ["@media (min-width:64.0625rem)"])).toBe(true);
    expect(canBothHold(["@media not (min-width:48rem)"], ["@media (min-width:48rem)"])).toBe(false);
    expect(canBothHold(["@media (max-width: 639px)"], ["@media (min-width:48rem)"])).toBe(false);
    expect(canBothHold(["@media (width<768px)"], ["@media (min-width:768px)"])).toBe(false);
    expect(canBothHold(["@media (hover: hover)"], ["@media (hover: none)"])).toBe(false);
    expect(canBothHold([], ["@media (prefers-reduced-motion: reduce)"])).toBe(true);
    expect(canBothHold(["@supports (animation-timeline: scroll())"], ["@media (min-width:48rem)"])).toBe(true);
  });

  test("the sheet's units keep their conditions, and a comment is no unit", () => {
    const units = parseSheet("/* note */ .a { color: red } @media (min-width:48rem) { .b, .c:hover { margin: 0 } } @keyframes spin { to { rotate: 1turn } }");
    expect(units.map((unit) => [unit.kind, unit.context, unit.prelude])).toEqual([
      ["rule", [], ".a"],
      ["rule", ["@media (min-width:48rem)"], ".b,.c:hover"],
      ["at", [], "@keyframes spin"],
    ]);
    expect(units[1]!.specificities).toEqual([[0, 1, 0], [0, 2, 0]]);
  });

  test("the same sheet is identical, and the same rules cut into other files in the old order are too", () => {
    const sheet = ".a { color: red }\n.b { color: blue }\n";
    expect(compareSheets(sheet, sheet)).toMatchObject({ identical: true, lost: [], added: [], moved: 0, conflicts: [] });
    expect(compareSheets(sheet, ".a{color:red}\n/* cut */\n.b{color:blue}")).toMatchObject({ identical: false, lost: [], added: [], moved: 0, conflicts: [] });
  });

  test("two rules that change order could conflict when they set a property, at one specificity, under conditions that can both hold", () => {
    const before = ".a { margin-top: 1px } .b { margin: 0 }";
    expect(compareSheets(before, ".b { margin: 0 } .a { margin-top: 1px }").conflicts).toEqual([{ first: ".a {margin-top:1px}", second: ".b {margin:0}", properties: ["margin-top"] }]);
  });

  test("a change of order is harmless with no property in common, another specificity, another importance or widths that never meet", () => {
    expect(compareSheets(".a { color: red } .b { margin: 0 }", ".b { margin: 0 } .a { color: red }").conflicts).toEqual([]);
    expect(compareSheets(".a { color: red } .b .c { color: blue }", ".b .c { color: blue } .a { color: red }")).toMatchObject({ crossed: 1, conflicts: [] });
    expect(compareSheets(".a { color: red !important } .b { color: blue }", ".b { color: blue } .a { color: red !important }")).toMatchObject({ crossed: 0, conflicts: [] });
    const narrow = "@media not (min-width:48rem) { .a { color: red } } @media (min-width:48rem) { .b { color: blue } }";
    const swapped = "@media (min-width:48rem) { .b { color: blue } } @media not (min-width:48rem) { .a { color: red } }";
    expect(compareSheets(narrow, swapped)).toMatchObject({ crossed: 1, conflicts: [] });
  });

  test("a rule lost, added or written twice is named, and two keyframes of one name that change order conflict", () => {
    expect(compareSheets(".a { color: red }", ".b { color: red }")).toMatchObject({ lost: [".a {color:red}"], added: [".b {color:red}"] });
    expect(compareSheets(".a { color: red }", ".a { color: red } .a { color: red }").added).toEqual([".a {color:red}"]);
    const frames = "@keyframes x { to { opacity: 0 } } @keyframes x { to { opacity: 1 } }";
    expect(compareSheets(frames, "@keyframes x { to { opacity: 1 } } @keyframes x { to { opacity: 0 } }").conflicts).toHaveLength(1);
  });
});
