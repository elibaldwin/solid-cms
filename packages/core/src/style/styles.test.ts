import { expect, test } from "bun:test";
import type { Block } from "../schema/blocks";
import { applyOp } from "../content/ops";
import { migrateBlocks } from "../migrate/content";
import { defineConfig } from "../config/define";
import { ConfigError, type TokenGroup } from "../schema/config";
import { f } from "../schema/fields";
import { validateBlocks } from "../content/validate";
import { comp } from "../test/fixture";
import { expandFragments } from "../content/fragments";
import { fragmentType } from "../schema/types";
import { HIDDEN_PROPERTY, resolveStyleRules, sectionOf, styleRuleIssues } from "./sections";
import { blockClass, blockClasses, blocksCss, blockStylesCss, formatCss, isHiddenAt, pageCss, styleProblem, tokensCss, variantOf, withBreakpoints } from "./styles";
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

test("STYLE-1 and STYLE-3: tokens declared once become custom properties", () => {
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

test("STYLE-4: a host's styleOutput changes what a block's class compiles to, and the stored styles stay", () => {
  const block: Block = { id: "a", type: "Card", props: {}, styles: { "": { display: { raw: "flex" } } } };
  const config = { ...make(), styleOutput: (each: Block) => (each.id === "a" ? { "": { width: { raw: "fit-content" } } } : each.styles) };
  expect(blocksCss(config, [block])).toBe(".c-a{width:fit-content}");
  expect(block.styles).toEqual({ "": { display: { raw: "flex" } } });
  expect(blocksCss(make(), [block])).toBe(".c-a{display:flex}");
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
        ":visited": { color: { raw: "red" } },
      },
    },
  ];
  expect(validateBlocks(make(), bad).map((issue) => `${issue.path} ${issue.message}`)).toEqual([
    'blocks/x/styles/base/color uses unknown token "color.nope"',
    "blocks/x/styles/base/Bad Prop is not a CSS property name",
    "blocks/x/styles/base/width is not a valid raw value",
    'blocks/x/styles/xl uses unknown breakpoint "xl"',
    'blocks/x/styles/:visited uses unknown state "visited"',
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

test("STYLEUI-4: states compile in cascade order, base then hover, focus-visible and active, within each breakpoint", () => {
  const page: Block[] = [
    {
      id: "a",
      type: "Box",
      props: {},
      styles: {
        ":active": { color: { raw: "red" } },
        "md:hover": { color: { raw: "blue" } },
        ":focus-visible": { outline: { raw: "2px solid" } },
        ":hover": { color: { raw: "green" } },
        "": { color: { raw: "black" } },
      },
    },
  ];
  expect(blocksCss(make(), page)).toBe(
    ".c-a{color:black}.c-a:hover{color:green}.c-a:focus-visible{outline:2px solid}.c-a:active{color:red}@media (min-width:768px){.c-a:hover{color:blue}}",
  );
  expect(validateBlocks(make(), [{ ...page[0]!, styles: { ":visited": { color: { raw: "red" } } } }])).toEqual([{ path: "blocks/a/styles/:visited", message: 'uses unknown state "visited"' }]);
});

test("STYLEUI-1: hiding a block at a breakpoint hides it for that breakpoint's range only", () => {
  const hide = { [HIDDEN_PROPERTY]: { raw: "true" } };
  const at = (condition: string): Block[] => [{ id: "a", type: "Box", props: {}, styles: { [condition]: hide, "": { ...(condition === "" ? hide : {}), color: { raw: "red" } } } }];
  expect(blocksCss(make(), at(""))).toBe(".c-a{color:red}@media (width<768px){.c-a{display:none!important}}");
  expect(blocksCss(make(), at("md"))).toBe(".c-a{color:red}@media (min-width:768px) and (width<1024px){.c-a{display:none!important}}");
  expect(blocksCss(make(), at("lg"))).toBe(".c-a{color:red}@media (min-width:1024px){.c-a{display:none!important}}");
  expect(isHiddenAt(at("md")[0]!, "md")).toBe(true);
  expect(isHiddenAt(at("md")[0]!, "lg")).toBe(false);
  expect(validateBlocks(make(), [{ id: "a", type: "Box", props: {}, styles: { ":hover": hide } }])[0]?.message).toBe("can't depend on a state");
});

test("STYLEUI-5: sections and raw values can be limited per component and by the host's rule; what is already stored is let through", () => {
  expect(["display", "padding-top", "color", "border-top-left-radius", HIDDEN_PROPERTY, "cursor", "--my-var"].map(sectionOf)).toEqual([
    "layout", "spacing", "typography", "border", "visibility", "custom", "custom",
  ]);
  // A component's own sections and the host's rule are intersected.
  const text = resolveStyleRules(["typography", "spacing", "custom"], { raw: false, sections: ["typography", "layout"] });
  expect([...text.sections]).toEqual(["typography"]);
  expect(text.raw).toBe(false);
  expect(resolveStyleRules(undefined, undefined).sections.size).toBe(10);

  const config = defineConfig({
    components: [{ ...comp("Text", {}), styleSections: ["typography", "spacing"] }, comp("Box", {})],
    tokens: tokens("#00f"),
    styleRules: ({ user, type }) => (user?.role === "admin" ? undefined : { raw: false, ...(type === "legal" ? { sections: [] } : {}) }),
  });
  const editor = { id: "e", role: "editor" };
  const before: Block[] = [{ id: "t", type: "Text", props: {}, styles: { "": { color: { raw: "#123" } } } }];
  const after: Block[] = [
    { id: "t", type: "Text", props: {}, styles: { "": { color: { raw: "#123" }, "font-size": { raw: "3rem" }, padding: { token: "spacing.4" }, display: { token: "spacing.2" } } } },
    { id: "b", type: "Box", props: {}, styles: { md: { [HIDDEN_PROPERTY]: { raw: "true" }, "background-color": { token: "color.brand" } } } },
  ];
  const issues = (user: { id: string; role: string } | null, type = "landingPage") => styleRuleIssues(after, before, (block) => config.stylesFor({ user, type, component: block.type }));
  expect(issues({ id: "a", role: "admin" })).toEqual([{ path: "blocks/t/styles/base/display", message: "may not be styled here" }]);
  expect(issues(editor)).toEqual([
    { path: "blocks/t/styles/base/font-size", message: "must be a design token" },
    { path: "blocks/t/styles/base/display", message: "may not be styled here" },
  ]);
  expect(issues(editor, "legal").map((issue) => issue.path)).toHaveLength(5);
});


const withVariants = () =>
  defineConfig({
    components: [
      {
        ...comp("Button", { label: f.text() }),
        variants: {
          primary: { styles: { "": { color: { token: "color.brand" } }, md: { padding: { token: "spacing.4" } } } },
          ghost: { label: "Quiet", styles: { "": { color: { token: "color.text" } } } },
        },
      },
      { ...comp("Section", { heading: f.text() }, { children: {} }), elements: ["section", "article", "div"] },
    ],
    tokens: tokens("#00f"),
  });

test("STYLEUI-8: a component's variants compile once each, before the blocks' own styles, and the first is the default", () => {
  const config = withVariants();
  const tree: Block[] = [
    { id: "a", type: "Button", props: {} },
    { id: "b", type: "Button", props: {}, variant: "ghost", styles: { "": { color: { raw: "red" } } } },
    { id: "c", type: "Button", props: {}, variant: "primary" },
  ];
  expect(blocksCss(config, tree)).toBe(
    [
      ".v-Button-primary{color:var(--color-brand)}",
      ".v-Button-ghost{color:var(--color-text)}",
      "@media (min-width:768px){.v-Button-primary{padding:var(--spacing-4)}}",
      // The block's own color comes after its variant's: it wins at every width.
      ".c-b{color:red}",
    ].join(""),
  );
  expect(variantOf(config.components.get("Button"), {})).toBe("primary");
  expect(blockClasses(config, tree[0]!, "a")).toBe("v-Button-primary");
  expect(blockClasses(config, tree[1]!, "b")).toBe("v-Button-ghost c-b");
  // A component without variants gives a block only its own class, and only once it has styles.
  expect(blockClasses(config, { type: "Section" }, "s")).toBeUndefined();
});

test("STYLEUI-8: a variant is checked like stored styles when the config is defined, and a block may only name a declared one", () => {
  const define = (styles: Record<string, Record<string, { token: string } | { raw: string }>>, name = "primary") =>
    defineConfig({ components: [{ ...comp("Button", {}), variants: { [name]: { styles } } }], tokens: tokens("#00f") });
  expect(() => define({ "": { color: { token: "color.nope" } } })).toThrow('Variant "primary" of component "Button": styles/base/color uses unknown token "color.nope"');
  expect(() => define({ "": { color: { raw: "red" } } }, "Primary Look")).toThrow("lowercase letters, digits and dashes");
  expect(() => define({ "": { [HIDDEN_PROPERTY]: { raw: "1" } } })).toThrow("hides the block");
  const config = withVariants();
  expect(validateBlocks(config, [{ id: "a", type: "Button", props: {}, variant: "loud" }])).toEqual([{ path: "blocks/a/variant", message: 'uses unknown variant "loud"' }]);
  expect(validateBlocks(config, [{ id: "a", type: "Button", props: {}, variant: "ghost" }])).toEqual([]);
});

test("STYLEUI-9: element choices become an ordinary prop, from a closed list of elements", () => {
  const config = withVariants();
  const element = config.components.get("Section")!.props.element!;
  expect(element.kind).toBe("select");
  expect(element.options).toMatchObject({ default: "section", group: "HTML" });
  expect(validateBlocks(config, [{ id: "a", type: "Section", props: { element: "article" } }])).toEqual([]);
  expect(validateBlocks(config, [{ id: "a", type: "Section", props: { element: "script" } }])[0]?.path).toBe("blocks/a/element");
  expect(() => defineConfig({ components: [{ ...comp("Bad", {}), elements: ["script"] }] })).toThrow('offers element "script"');
  expect(() => defineConfig({ components: [{ ...comp("Bad", { element: f.text() }), elements: ["div"] }] })).toThrow('a prop called "element"');
});

test("STYLEUI-9: an anchor is a plain name, unique on the page, and setting one is an undoable step", () => {
  const config = withVariants();
  const tree: Block[] = [
    { id: "a", type: "Button", props: {}, anchor: "menu" },
    { id: "b", type: "Section", props: {}, slots: { children: [{ id: "c", type: "Button", props: {}, anchor: "menu" }] } },
    { id: "d", type: "Button", props: {}, anchor: "2 words" },
  ];
  expect(validateBlocks(config, tree)).toEqual([
    { path: "blocks/c/anchor", message: '"menu" is already another block\'s anchor' },
    { path: "blocks/d/anchor", message: "must start with a letter, and hold only letters, digits, dashes and underscores" },
  ]);
  const doc = { fields: {}, blocks: [{ id: "a", type: "Button", props: {} } as Block] };
  const undo = applyOp(doc, { type: "setAttr", block: "a", name: "anchor", value: "opening-hours" });
  expect(doc.blocks[0]!.anchor).toBe("opening-hours");
  applyOp(doc, undo);
  expect("anchor" in doc.blocks[0]!).toBe(false);
});

test("VIEW-7: a raw value can differ in the dark scheme, as a state after the others, on the system's setting and the host's attribute", () => {
  const styles = { "": { color: { raw: "#222" } }, ":hover": { color: { raw: "#000" } }, ":dark": { color: { raw: "#eee" } }, "md:dark": { "background-color": { raw: "#111" } } };
  const tree: Block[] = [{ id: "a", type: "Box", props: {}, styles }];
  expect(blocksCss(make(), tree)).toBe(
    [".c-a{color:#222}", ".c-a:hover{color:#000}", "@media (prefers-color-scheme:dark){.c-a{color:#eee}}", "@media (min-width:768px) and (prefers-color-scheme:dark){.c-a{background-color:#111}}"].join(""),
  );
  // With a scheme attribute, the attribute decides, either way, as it does for tokens.
  const withAttribute = defineConfig({ components: [comp("Box", {}, { children: {} })], tokens: tokens("#00f"), editor: { colorScheme: { attribute: "data-theme" } } });
  expect(blocksCss(withAttribute, [{ id: "a", type: "Box", props: {}, styles: { ":dark": { color: { raw: "#eee" } } } }])).toBe(
    '@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) .c-a{color:#eee}}[data-theme="dark"] .c-a{color:#eee}',
  );
  expect(validateBlocks(make(), tree)).toEqual([]);
  expect(validateBlocks(make(), [{ id: "b", type: "Box", props: {}, styles: { ":dark": { [HIDDEN_PROPERTY]: { raw: "1" } } } }])[0]?.message).toBe("can't depend on a state");
});

test("FRAG-4's COULD: a fragment offers a block's style as a parameter; each place sets one of the site's tokens, in its own CSS", () => {
  const config = defineConfig({ types: [fragmentType()], components: [comp("Box", { label: f.text() }, { children: {} })], tokens: tokens("#00f") });
  const fragment = { id: "f1", name: "Promo", blocks: [{ id: "box", type: "Box", props: {}, styles: { "": { color: { raw: "red" } } } }], params: [{ block: "box", prop: "style:background-color" }] };
  const placed = (id: string, value?: unknown): Block => ({ id, type: "Fragment", props: { fragment: "f1", ...(value ? { overrides: { box: { type: "Box", props: { "style:background-color": value } } } } : {}) } });
  const blocks = expandFragments([placed("i1", { token: "color.brand" }), placed("i2")], { f1: fragment });
  expect(blocksCss(config, blocks)).toBe(".c-i1__box{color:red;background-color:var(--color-brand)}.c-i2__box{color:red}");
  // A value is checked like the token field it stands for, and only the styles a fragment can offer are accepted.
  expect(validateBlocks(config, [placed("i3", { token: "color.brand" })])).toEqual([]);
  expect(validateBlocks(config, [placed("i3", { token: "spacing.2" })])[0]).toEqual({ path: "blocks/i3/overrides/box/style:background-color", message: "must be a color token" });
  const wide = { id: "i4", type: "Fragment", props: { fragment: "f1", overrides: { box: { type: "Box", props: { "style:width": { raw: "10px" } } } } } };
  expect(validateBlocks(config, [wide])[0]?.message).toBe("is not a style a fragment can offer");
});

test("a token can take another's value, whole or inside a value, and an unknown or circular reference is refused", () => {
  const config = defineConfig({
    tokens: {
      palette: { white: { $value: "#ffffff" }, ink: { $value: { light: "#111", dark: "#eee" } } },
      color: {
        surface: { $value: "{palette.white}" },
        veil: { $value: "color-mix(in srgb, {palette.white} 60%, transparent)" },
        text: { $value: "{palette.ink}" },
      },
      weight: { bold: { $value: 600 }, strong: { $value: "{weight.bold}" } },
    },
  });
  expect(config.tokens["color.surface"]).toBe("#ffffff");
  expect(config.tokens["color.veil"]).toBe("color-mix(in srgb, #ffffff 60%, transparent)");
  expect(config.tokens["weight.strong"]).toBe(600);
  // A token that refers to one with a dark value follows it into the dark scheme.
  expect(config.darkTokens).toEqual({ "palette.ink": "#eee", "color.text": "#eee" });
  expect(() => defineConfig({ tokens: { color: { a: { $value: "{color.missing}" } } } })).toThrow('Token "color.a" refers to unknown token "color.missing".');
  expect(() => defineConfig({ tokens: { color: { a: { $value: "{color.b}" }, b: { $value: "{color.a}" } } } })).toThrow(ConfigError);
});

test("a token's value can change at a breakpoint, and the tokens that refer to it change with it", () => {
  const config = defineConfig({
    tokens: {
      breakpoint: { lg: { $value: "64rem" }, md: { $value: "48rem" } },
      type: { title: { $value: "2rem", $breakpoints: { md: "3rem", lg: "4rem" } }, lead: { $value: "1rem", $breakpoints: { md: "1.25rem" } } },
      text: { huge: { $value: "{type.title}" } },
    },
  });
  expect(config.tokens["type.title"]).toBe("2rem");
  expect(config.tokensAt).toEqual({ md: { "type.title": "3rem", "type.lead": "1.25rem", "text.huge": "3rem" }, lg: { "type.title": "4rem", "text.huge": "4rem" } });
  expect(tokensCss(config)).toBe(
    ":root{--type-title:2rem;--type-lead:1rem;--text-huge:2rem}" +
      "@media (min-width:48rem){:root{--type-title:3rem;--type-lead:1.25rem;--text-huge:3rem}}" +
      "@media (min-width:64rem){:root{--type-title:4rem;--text-huge:4rem}}",
  );
  expect(() => defineConfig({ tokens: { breakpoint: { md: { $value: "48rem" } }, type: { a: { $value: "1rem", $breakpoints: { xl: "2rem" } } } } })).toThrow('Token "type.a" has a value for unknown breakpoint "xl".');
  expect(() => defineConfig({ tokens: { breakpoint: { md: { $value: "48rem" } }, color: { a: { $value: { light: "#fff", dark: "#000" }, $breakpoints: { md: "#eee" } } } } })).toThrow(ConfigError);
});

test("a stylesheet names breakpoints by token, and gets their widths", () => {
  const config = defineConfig({ tokens: { breakpoint: { md: { $value: "48rem" }, "2xl": { $value: "97.5rem" } } } });
  expect(withBreakpoints("@media (--breakpoint-md){a{b:c}}@media not ( --breakpoint-2xl ){d{e:f}}", config)).toBe("@media (min-width:48rem){a{b:c}}@media not (min-width:97.5rem){d{e:f}}");
  expect(() => withBreakpoints("@media (--breakpoint-xl){}", config)).toThrow('breakpoint "xl"');
});

test("CSS-1: one block's styles for every breakpoint and state, its variant's apart, as stored or as the site writes them, laid out to be read", () => {
  const config = defineConfig({
    components: [{ ...comp("Button", {}), variants: { solid: { styles: { "": { color: { raw: "white" } } } }, ghost: { styles: { "": { color: { raw: "black" } } } } } }],
    tokens: tokens("#00f"),
    styleOutput: (block) => (block.styles ? { ...block.styles, "": { ...block.styles[""], outline: { raw: "none" } } } : undefined),
  });
  const block: Block = { id: "b1", type: "Button", props: {}, variant: "ghost", styles: { "": { padding: { token: "spacing.2" } }, ":hover": { color: { token: "color.brand" } }, md: { padding: { raw: "2rem" } } } };
  const stored = blockStylesCss(config, block);
  expect(stored.variant).toEqual({ name: "ghost", css: ".v-Button-ghost{color:black}" });
  expect(stored.own).not.toContain("outline");
  expect(formatCss(stored.own)).toBe(
    [".c-b1 {", "  padding: var(--spacing-2);", "}", "", ".c-b1:hover {", "  color: var(--color-brand);", "}", "", "@media (min-width:768px) {", "  .c-b1 {", "    padding: 2rem;", "  }", "}"].join("\n"),
  );
  expect(blockStylesCss(config, block, { emitted: true }).own).toContain("outline:none");
  // With nothing set, nothing to show.
  expect(blockStylesCss(config, { id: "b2", type: "Button", props: {} })).toEqual({ variant: { name: "solid", css: ".v-Button-solid{color:white}" }, own: "" });
});

test("SMALL-19: a style a save would refuse is named with its reason, and never written into a stylesheet", () => {
  expect(styleProblem("--accent", "red } body { display:none")).toBe("A value can't contain ; { } < or >.");
  expect(styleProblem("--ac}cent")).toBe("A property name can only have letters, numbers and dashes.");
  expect(styleProblem("--accent", "tomato")).toBeUndefined();
  const config = defineConfig({ components: [comp("Box", {})] });
  const block: Block = { id: "b1", type: "Box", props: {}, styles: { "": { "--accent": { raw: "red } body { display:none" }, color: { raw: "red" } } } };
  const css = blocksCss(config, [block]);
  expect(css).toContain("color:red");
  expect(css).not.toContain("display:none");
});

test("STORED-1: a stored unset from a breakpoint up ends the narrower value there, so the component's own value applies", () => {
  const block: Block = {
    id: "a",
    type: "Box",
    props: {},
    styles: {
      "": { "padding-bottom": { raw: "1.25rem" }, "flex-direction": { raw: "column" }, color: { raw: "red" } },
      md: { "padding-bottom": { raw: "unset" } },
      lg: { "flex-direction": { raw: "unset" }, "margin-top": { raw: "unset" } },
    },
  };
  expect(blocksCss(make(), [block])).toBe(
    [
      "@media (width<768px){.c-a{padding-bottom:1.25rem}}",
      "@media (width<1024px){.c-a{flex-direction:column}}",
      ".c-a{color:red}",
      "@media (min-width:1024px){.c-a{margin-top:unset}}",
    ].join(""),
  );
  expect(block.styles![""]!["padding-bottom"]).toEqual({ raw: "1.25rem" });
});
