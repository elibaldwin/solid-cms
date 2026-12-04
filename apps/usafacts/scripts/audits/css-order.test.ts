import { describe, expect, test } from "bun:test";
import { canBothHold, compareSheets, longhands, parseSheet, specificity, couldBeOneElement, subjectOf, subjectsOf, withoutStates } from "./css-order";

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

test("CSSMOVE-1: a selector's subject is its last compound, with what its functions name left out", () => {
  expect(subjectOf(".uf-card:hover .uf-card-title")).toEqual({ tag: undefined, classes: ["uf-card-title"], pseudoElement: undefined, context: ["uf-card"] });
  expect(subjectOf(".uf-track > :has(.uf-chart-box:not([data-state])) a.uf-link::after")).toEqual({ tag: "a", classes: ["uf-link"], pseudoElement: "after", context: ["uf-track"] });
  expect(subjectOf(".uf-article .uf-article-body > *")).toEqual({ tag: undefined, classes: [], pseudoElement: undefined, context: ["uf-article", "uf-article-body"], parent: ["uf-article-body"] });
  expect(subjectOf(".md\\:display-4")).toEqual({ tag: undefined, classes: ["md:display-4"], pseudoElement: undefined });
  expect(subjectOf(".uf-a:before").pseudoElement).toBe("before");
});

test("CSSMOVE-1: two rules can style one element only where an element is seen with all their classes", () => {
  const together = [new Set(["uf-btn", "uf-featured-video-button"])];
  expect(couldBeOneElement(".uf-answer-grid", ".uf-page-item", together)).toBe(false);
  expect(couldBeOneElement(".uf-answer-grid", ".uf-page-item")).toBe(true);
  expect(couldBeOneElement(".uf-btn", ".uf-featured-video .uf-featured-video-button", together)).toBe(true);
  expect(couldBeOneElement(".uf-btn", ".uf-btn[data-size]", [])).toBe(true);
  expect(couldBeOneElement("a", "button", [])).toBe(false);
  expect(couldBeOneElement(".uf-btn::before", ".uf-btn", [])).toBe(false);
  expect(couldBeOneElement("a", ".uf-btn", [])).toBe(true);
});

test("CSSMOVE-1: a pair that changed order is a conflict only if its rules could style one element", () => {
  const before = ".uf-a { color: red; } .uf-b { color: blue; }";
  const after = ".uf-b { color: blue; } .uf-a { color: red; }";
  expect(compareSheets(before, after).conflicts).toHaveLength(1);
  expect(compareSheets(before, after, { together: [] }).conflicts).toHaveLength(0);
  expect(compareSheets(before, after, { together: [new Set(["uf-a", "uf-b", "uf-c"])] }).conflicts).toHaveLength(1);
});

test("CSSMOVE-1: an :is() in a selector's subject gives a subject for each choice, and states are left out to match", () => {
  expect(subjectsOf(":is(.uf-dialog, .uf-sheet)[open]").map((each) => each.classes)).toEqual([["uf-dialog"], ["uf-sheet"]]);
  expect(couldBeOneElement(".uf-table-tab", ":is(.uf-dialog, .uf-sheet)", [])).toBe(false);
  expect(couldBeOneElement(".uf-sheet[open]", ":is(.uf-dialog, .uf-sheet)", [])).toBe(true);
  expect(withoutStates(".uf-card:hover .uf-card-title::after")).toBe(".uf-card .uf-card-title");
  expect(withoutStates(".uf-menu > :focus-visible")).toBe(".uf-menu > *");
});

test("CSSMOVE-1: selectors both seen in the sample pages could style one element only if one element matched both", () => {
  const matched = new Map([[".uf-logo svg", new Set(["0:12"])], [".uf-modal-close svg", new Set(["0:40", "1:7"])], ["svg", new Set(["0:12", "0:40", "1:7"])]]);
  expect(couldBeOneElement(".uf-logo svg", ".uf-modal-close svg", { matched })).toBe(false);
  expect(couldBeOneElement(".uf-logo svg", "svg", { matched })).toBe(true);
  expect(couldBeOneElement(".uf-logo svg", ".uf-unseen svg", { matched })).toBe(true);
  expect(couldBeOneElement(".uf-logo:hover svg", ".uf-modal-close svg", { matched })).toBe(false);
});

test("CSSMOVE-1: a selector not seen in the samples meets a seen one only where an element the seen one matched could be its subject", () => {
  const matched = new Map([[".uf-vbanner-video", new Set(["0:3"])], [".uf-guide-card", new Set(["0:9"])]]);
  const elements = new Map([["0:3", { tag: "div", classes: new Set(["uf-vbanner-video"]) }], ["0:8", { tag: "div", classes: new Set(["uf-guide-intro"]) }], ["0:9", { tag: "h2", classes: new Set(["uf-guide-card", "uf-x"]), parent: "0:8" }]]);
  expect(couldBeOneElement(".uf-guide-intro h2", ".uf-vbanner-video", { matched, elements })).toBe(false);
  expect(couldBeOneElement(".uf-guide-intro h2", ".uf-guide-card", { matched, elements })).toBe(true);
  expect(couldBeOneElement(".uf-guide-intro .uf-x", ".uf-guide-card", { matched, elements })).toBe(true);
  expect(couldBeOneElement(".uf-unseen .uf-x", ".uf-guide-card", { matched, elements })).toBe(false);
  expect(couldBeOneElement(".uf-unseen .uf-y", ".uf-guide-card", { matched, elements })).toBe(false);
});

test("CSSMOVE-1: a selector not seen in the samples meets a seen one only under the ancestors it names", () => {
  const matched = new Map([[".uf-landing-header-title", new Set(["0:5"])]]);
  const elements = new Map([["0:1", { tag: "header", classes: new Set(["uf-landing-header"]) }], ["0:5", { tag: "h1", classes: new Set(["uf-landing-header-title"]), parent: "0:1" }]]);
  expect(couldBeOneElement(".uf-tag-index-grid > *", ".uf-landing-header-title", { matched, elements })).toBe(false);
  expect(couldBeOneElement(".uf-landing-header > *", ".uf-landing-header-title", { matched, elements })).toBe(true);
  expect(couldBeOneElement(".uf-tag-index-grid + *", ".uf-landing-header-title", { matched, elements })).toBe(true);
  expect(withoutStates(".uf-trail a:is(:hover, :focus-visible)")).toBe(".uf-trail a");
});

test("CSSMOVE-1: a child selector meets a seen element only when its parent has the classes named", () => {
  const matched = new Map([[".uf-card-title", new Set(["0:3"])]]);
  const elements = new Map([["0:1", { tag: "div", classes: new Set(["uf-body"]) }], ["0:2", { tag: "div", classes: new Set(["uf-card"]), parent: "0:1" }], ["0:3", { tag: "h3", classes: new Set(["uf-card-title"]), parent: "0:2" }]]);
  expect(couldBeOneElement(".uf-body > *", ".uf-card-title", { matched, elements })).toBe(false);
  expect(couldBeOneElement(".uf-card > *", ".uf-card-title", { matched, elements })).toBe(true);
});

test("CSSMOVE-1: two rules that set a property to the same value can trade places", () => {
  const before = ".uf-a > summary { display: none; }\n.uf-b > summary { display: none; }";
  const after = ".uf-b > summary { display: none; }\n.uf-a > summary { display: none; }";
  expect(compareSheets(before, after).conflicts).toEqual([]);
  expect(compareSheets(before.replace("none; }\n", "block; }\n"), after.replace("none; }\n.uf-a", "none; }\n.uf-a").replace(".uf-a > summary { display: none; }", ".uf-a > summary { display: block; }")).conflicts).toHaveLength(1);
});

test("CSSMOVE-1: a space before a pseudo-class is a descendant combinator, and stays", () => {
  const [descendant, same] = parseSheet(".uf-help :is(a, b) { color: red; }\n.uf-help:is(a, b) { color: red; }");
  expect(descendant!.key).toBe(".uf-help :is(a,b) {color:red;}");
  expect(same!.key).toBe(".uf-help:is(a,b) {color:red;}");
  expect(subjectOf(descendant!.selectors[0]!)).toEqual({ tag: undefined, classes: [], pseudoElement: undefined, context: ["uf-help"] });
  expect(subjectOf(same!.selectors[0]!).classes).toEqual(["uf-help"]);
});
