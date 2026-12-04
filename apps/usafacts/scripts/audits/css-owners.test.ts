import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { allowedOwners, appViolations, classesIn, joinOrder, violations, type Owned } from "./css-owners";

const owned = (...names: string[]): Owned => ({ names: new Set(names), prefixes: [] });
const owners = new Map<string, Owned>([
  ["src/blocks/cards/a", owned("uf-a", "uf-a-title", "uf-shared")],
  ["src/blocks/cards/b", owned("uf-b", "uf-shared")],
  ["src/pages/answer-page", owned("uf-page")],
]);
const check = (css: string) => violations("a.css", css, owners.get("src/blocks/cards/a")!, owners).map((each) => [each.selector, each.names.page, each.names.block]);

test("CSSMOVE-2: a block's views give its classes, and the starts of those they finish at run time", () => {
  const found = classesIn('<div class="uf-card uf-card-title">{`uf-card-${size}`}</div>');
  expect([...found.names]).toEqual(["uf-card", "uf-card-title"]);
  expect(found.prefixes).toEqual(["uf-card-"]);
});

test("CSSMOVE-2: a block's rule may style what the block draws inside itself, but not start from another block or name a page", () => {
  expect(check(".uf-a .uf-b { color: red; }")).toEqual([]);
  expect(check(".uf-shared .uf-a-title, .cms-rich-text { color: red; }")).toEqual([]);
  expect(check(".uf-b > .uf-a-title { color: red; }")).toEqual([[".uf-b>.uf-a-title", [], ["uf-b"]]]);
  expect(check("@media (min-width: 48rem) { .uf-page .uf-a { margin: 0; } }")).toEqual([[".uf-page .uf-a", ["uf-page"], []]]);
});

test("CSSMOVE-2: css.ts joins the blocks' sheets before the pages', every sheet in its list, the type styles last", () => {
  const cssTs = (join: string, blocks = "a") => `import a from "../blocks/x/a.css?inline";
import p from "../pages/y/p.css?inline";
const blocks = [${blocks}];
const pages = [p];
export const siteCss = () => fontFaceCss() + withBreakpoints([${join}].join("") + typeCss, config);`;
  expect(joinOrder(cssTs("css, ...blocks, dialog, ...pages"))).toEqual([]);
  expect(joinOrder(cssTs("css, ...pages, ...blocks"))).toEqual(["the pages' sheets aren't joined after the blocks'"]);
  expect(joinOrder(cssTs("css, ...blocks, ...pages", ""))).toEqual(["a isn't in the blocks list"]);
});

test("CSSMOVE-2: in this app, every block rule that isn't the block's has its reason, and css.ts joins in order", () => {
  const app = join(import.meta.dir, "../..");
  const listed = allowedOwners();
  expect(appViolations(app).found.map((each) => `${each.sheet} ${each.selector}`)).toEqual(listed.map((each) => `${each.sheet} ${each.selector}`));
  expect(listed.every((each) => each.reason.length > 20)).toBe(true);
  expect(joinOrder(readFileSync(join(app, "src/design/css.ts"), "utf8"))).toEqual([]);
});
