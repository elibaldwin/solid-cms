import { expect, test } from "bun:test";
import type { Block } from "../content/blocks";
import { applyOp } from "../content/ops";
import { migrateBlocks } from "../migrate/content";
import { defineConfig, type TokenGroup } from "../schema/config";
import { f } from "../schema/fields";
import { validateBlocks } from "../schema/validate";
import { comp } from "../test/fixture";
import { blockClass, blocksCss, pageCss, tokensCss } from "./styles";
import { tailwindTheme, tailwindThemeCss } from "./tailwind";

const tokens = (brand: string): TokenGroup => ({
  color: { brand: { $value: brand }, text: { $value: "#111" } },
  spacing: { 2: { $value: "0.5rem" }, 4: { $value: "1rem" } },
  radius: { md: { $value: "6px" } },
  breakpoint: { lg: { $value: "1024px" }, md: { $value: "768px" } },
});
const make = (brand = "#00f", aliases: Record<string, string> = {}) =>
  defineConfig({ components: [comp("Box", { label: f.text() }, { children: {} })], tokens: tokens(brand), tokenAliases: aliases });

const blocks = (): Block[] => [
  {
    id: "a",
    type: "Box",
    props: {},
    styles: {
      "": { color: { token: "color.brand" }, padding: { token: "spacing.4" } },
      lg: { padding: { raw: "3rem" } },
      md: { padding: { token: "spacing.2" } },
      ":hover": { color: { token: "color.text" } },
    },
    slots: { children: [{ id: "b", type: "Box", props: {}, styles: { "": { "border-radius": { token: "radius.md" } } } }] },
  },
  { id: "plain", type: "Box", props: {}, styles: { "": {} } },
];

test("STYLE-3: tokens become custom properties", () => {
  expect(tokensCss(make())).toBe(":root{--color-brand:#00f;--color-text:#111;--spacing-2:0.5rem;--spacing-4:1rem;--radius-md:6px}");
});

test("STYLE-4: block styles compile to static CSS on a class derived from the block id", () => {
  expect(blockClass("a")).toBe("c-a");
  expect(blocksCss(make(), blocks())).toBe(
    [
      ".c-a{color:var(--color-brand);padding:var(--spacing-4)}",
      ".c-b{border-radius:var(--radius-md)}",
      ".c-a:hover{color:var(--color-text)}",
      "@media (min-width:768px){.c-a{padding:var(--spacing-2)}}",
      "@media (min-width:1024px){.c-a{padding:3rem}}",
    ].join(""),
  );
});

test("declaration order does not depend on the order styles were stored in", () => {
  const styles = (entries: [string, string][]): Block[] => [
    { id: "a", type: "Box", props: {}, styles: { "": Object.fromEntries(entries.map(([property, raw]) => [property, { raw }])) } },
  ];
  const one = blocksCss(make(), styles([["padding-top", "1px"], ["padding", "2px"], ["color", "red"]]));
  const two = blocksCss(make(), styles([["color", "red"], ["padding", "2px"], ["padding-top", "1px"]]));
  expect(one).toBe(".c-a{color:red;padding:2px;padding-top:1px}");
  expect(two).toBe(one);
});

test("STYLE-2: changing a token's value changes the page's CSS and nothing in the content", () => {
  const content = blocks();
  const before = pageCss(make("#00f"), content);
  const after = pageCss(make("#f00"), content);
  expect(before).toContain("--color-brand:#00f");
  expect(after).toContain("--color-brand:#f00");
  expect(after.replace("#f00", "#00f")).toBe(before);
  expect(content).toEqual(blocks());
  expect(JSON.stringify(content)).not.toMatch(/#00f|#f00/);
});

test("styles are validated: tokens, breakpoints, states, property names and raw values", () => {
  const bad: Block[] = [
    {
      id: "x",
      type: "Box",
      props: {},
      styles: {
        "": { color: { token: "color.nope" }, "Bad Prop": { raw: "1px" }, width: { raw: "1px; } body { display: none" } },
        xl: { color: { raw: "red" } },
        ":active": { color: { raw: "red" } },
      },
    },
  ];
  expect(validateBlocks(make(), bad).map((issue) => `${issue.path} ${issue.message}`)).toEqual([
    'blocks/x/styles/base/color uses unknown token "color.nope"',
    "blocks/x/styles/base/Bad Prop is not a CSS property name",
    "blocks/x/styles/base/width is not a valid raw value",
    'blocks/x/styles/xl uses unknown breakpoint "xl"',
    'blocks/x/styles/:active uses unknown state "active"',
  ]);
  expect(validateBlocks(make(), blocks())).toEqual([]);
});

test("MIGRATE-6: a renamed token is rewritten inside block styles", () => {
  const renamed = defineConfig({
    components: [comp("Box", { label: f.text() }, { children: {} })],
    tokens: { ...tokens("#00f"), color: { primary: { $value: "#00f" }, text: { $value: "#111" } } },
    tokenAliases: { "color.brand": "color.primary" },
  });
  const [first] = migrateBlocks(renamed, blocks());
  expect(first?.styles?.[""]).toEqual({ color: { token: "color.primary" }, padding: { token: "spacing.4" } });
  expect(first?.styles?.lg).toEqual({ padding: { raw: "3rem" } });
});

test("a style operation sets and removes one property, and returns its inverse", () => {
  const doc = { fields: {}, blocks: blocks() };
  const inverse = applyOp(doc, { type: "setStyle", block: "b", condition: "md", property: "margin", value: { token: "spacing.2" } });
  expect(doc.blocks[0]?.slots?.children?.[0]?.styles).toEqual({ "": { "border-radius": { token: "radius.md" } }, md: { margin: { token: "spacing.2" } } });
  applyOp(doc, inverse);
  expect(doc.blocks[0]?.slots?.children?.[0]?.styles?.md).toEqual({});
});

test("STYLE-3: the Tailwind adapter builds a theme from the same tokens", () => {
  expect(tailwindTheme(make())).toEqual({
    colors: { brand: "var(--color-brand)", text: "var(--color-text)" },
    spacing: { 2: "var(--spacing-2)", 4: "var(--spacing-4)" },
    borderRadius: { md: "var(--radius-md)" },
    screens: { lg: "1024px", md: "768px" },
  });
  expect(tailwindThemeCss(make())).toContain("  --color-brand: #00f;\n");
});

test("VIEW-7: a token with a value per color scheme switches under prefers-color-scheme, and under the host's attribute", () => {
  const schemed: TokenGroup = {
    color: { surface: { $value: { light: "#fff", dark: "#111" } }, text: { $value: { light: "#111", dark: "#eee" } }, brand: { $value: "#00f" } },
    spacing: { 2: { $value: "0.5rem" } },
    breakpoint: { md: { $value: "768px" } },
  };
  const config = defineConfig({ tokens: schemed });
  // The plain value of a schemed token is its light one, so everything that reads a token's value keeps working.
  expect(config.tokens["color.surface"]).toBe("#fff");
  expect(config.darkTokens).toEqual({ "color.surface": "#111", "color.text": "#eee" });
  expect(tokensCss(config)).toBe(
    ":root{--color-surface:#fff;--color-text:#111;--color-brand:#00f;--spacing-2:0.5rem}" + "@media (prefers-color-scheme:dark){:root{--color-surface:#111;--color-text:#eee}}",
  );

  // With an attribute declared, it decides in both directions, whatever the system says.
  const withAttribute = defineConfig({ tokens: schemed, editor: { colorScheme: { attribute: "data-theme" } } });
  expect(tokensCss(withAttribute)).toEndWith(
    '@media (prefers-color-scheme:dark){:root{--color-surface:#111;--color-text:#eee}}[data-theme="light"]{--color-surface:#fff;--color-text:#111}[data-theme="dark"]{--color-surface:#111;--color-text:#eee}',
  );
  // An attribute name that isn't one is ignored rather than written into the stylesheet.
  const unsafe = defineConfig({ tokens: schemed, editor: { colorScheme: { attribute: 'x"]{}*{' } } });
  expect(tokensCss(unsafe)).toBe(tokensCss(config));
  expect(tailwindThemeCss(unsafe)).toBe(tailwindThemeCss(config));

  // A block's own rules don't change: they point at the custom property, which is what switches.
  const page: Block[] = [{ id: "a", type: "Box", props: {}, styles: { "": { "background-color": { token: "color.surface" } } } }];
  expect(blocksCss(config, page)).toBe(".c-a{background-color:var(--color-surface)}");

  // The Tailwind adapter emits both values too.
  expect(tailwindTheme(config).colors).toEqual({ surface: "var(--color-surface)", text: "var(--color-text)", brand: "var(--color-brand)" });
  const css = tailwindThemeCss(withAttribute);
  expect(css).toContain("@theme {\n  --color-surface: #fff;\n  --color-text: #111;\n  --color-brand: #00f;\n  --spacing-2: 0.5rem;\n  --breakpoint-md: 768px;\n}");
  expect(css).toContain("@media (prefers-color-scheme: dark) {\n  :root {\n    --color-surface: #111;\n    --color-text: #eee;\n  }\n}");
  expect(css).toContain('[data-theme="dark"] {\n  --color-surface: #111;\n  --color-text: #eee;\n}');
  expect(tailwindThemeCss(make())).not.toContain("prefers-color-scheme");
});
