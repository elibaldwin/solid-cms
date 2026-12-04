// TOK-2: every design token of the live site, read from its code in place, checked against this app's tokens. Run by hand
// (`bun scripts/audits/tokens-audit.ts`): it needs the other repository, so it is never part of check or verify.
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { parseColor } from "@cms/core/color";
import config from "../../cms.config";
import { fontFaces } from "../../src/design/fonts";
import { headings } from "../../src/schema/tokens";

const SOURCE = process.env.CMS_APPLICATION ?? join(homedir(), "work/cms-application");

type Value = string | number;
/** One source token: the name it has here, its value (and its value from md up, for a type style), and where it is. */
export interface SourceToken {
  name: string;
  value: Value;
  md?: Value;
  from: string;
}

/** Differences the build makes on purpose, where the live site is off its own tokens (TOK-4). Each says what is used instead. */
const DELIBERATE: Readonly<Record<string, string>> = {
  "type.eyebrow.font-family": "the live class names the bare face, 'Aeonik Mono', with no fallback; here it is font.mono, the same face with the site's own fallback stack",
  "type.eyebrow-sm.font-family": "as type.eyebrow.font-family",
};

const stub: unknown = new Proxy(function () {}, { get: (_target, key) => (key === Symbol.toPrimitive ? () => "" : stub), apply: () => stub });

async function load() {
  // The live code's own imports that aren't installed here, and aren't needed to read its values.
  Bun.plugin({
    name: "cms-application-stubs",
    setup(build) {
      build.module("tailwind-scrollbar-hide", () => ({ exports: { default: {} }, loader: "object" }));
      build.module("tailwindcss/plugin", () => ({ exports: { default: (handler: unknown) => ({ handler }) }, loader: "object" }));
      build.module("zod", () => ({ exports: { z: stub }, loader: "object" }));
    },
  });
  const tailwind = await import(join(SOURCE, "tailwind.config.ts"));
  const colors = await import(join(SOURCE, "src/styles/tokens/colors.ts"));
  const banner = await import(join(SOURCE, "src/components/page-banner/page-banner.constants.ts"));
  const text = (path: string) => Bun.file(join(SOURCE, path)).text();
  return {
    tailwind,
    colors,
    banner,
    globals: await text("src/app/globals.css"),
    builder: await text("src/design-tokens.builder.ts"),
    richText: await text("src/components/rich-text/rich-text.tsx"),
    richTextCss: await text("src/components/rich-text/rich-text.module.css"),
  };
}

type Css = Record<string, unknown>;

/** Every token the live site's design system declares, under the name it has here. */
export async function readSource(): Promise<{ tokens: SourceToken[]; headings: Record<string, string>; fonts: { family: string; weight: number; style: string; files: string[] }[]; values: { value: string; from: string }[] }> {
  const source = await load();
  const tokens: SourceToken[] = [];
  const add = (name: string, value: Value, from: string, md?: Value) => tokens.push({ name, value, from, ...(md !== undefined ? { md } : {}) });
  const { BASE_COLORS, UI_COLORS, THEME_COLORS } = source.colors as Record<string, Record<string, Record<string, string> | string>>;
  const tw = source.tailwind as Record<string, Record<string, string>> & { default: { theme: Record<string, unknown> & { extend: Record<string, unknown> }; plugins: { handler?: (api: Record<string, unknown>) => void }[] } };

  // colors.ts: the scales, the UI aliases and the theme colors.
  for (const [scale, steps] of Object.entries(BASE_COLORS!)) {
    if (typeof steps === "string") add(`palette.${scale}`, steps, `colors.ts BASE_COLORS.${scale}`);
    else for (const [step, value] of Object.entries(steps)) add(`palette.${scale}.${step}`, value, `colors.ts BASE_COLORS.${scale}[${step}]`);
  }
  const key = (name: string) => (name === "DEFAULT" ? "default" : name);
  for (const [group, entries] of Object.entries(UI_COLORS!)) {
    if (typeof entries === "string") add(`color.${group}`, entries, `colors.ts UI_COLORS["${group}"]`);
    else for (const [name, value] of Object.entries(entries)) add(`color.${group}.${key(name)}`, value, `colors.ts UI_COLORS.${group}["${name}"]`);
  }
  // The theme colors are copies of two scales, as Builder's theme-color entries are: they are those scales here.
  for (const [theme, steps] of Object.entries(THEME_COLORS!)) {
    for (const [step, value] of Object.entries(steps as Record<string, string>)) if (step !== "name") add(`palette.${theme.toLowerCase()}.${step}`, value, `colors.ts THEME_COLORS.${theme}[${step}]`);
  }

  // The page banner themes.
  const classColor = (className: string) => {
    const [, scale, step] = /^(?:text|bg)-([a-z]+)(?:-(\d+))?$/.exec(className) ?? [];
    const found = step ? (BASE_COLORS![scale!] as Record<string, string> | undefined)?.[step] : (BASE_COLORS![scale!] as string | undefined);
    if (!found) throw new Error(`The banner class "${className}" isn't a palette color.`);
    return found;
  };
  for (const [theme, values] of Object.entries((source.banner as { BANNER_THEMES: Record<string, Record<string, string>> }).BANNER_THEMES)) {
    const name = `banner.${theme.toLowerCase().replaceAll("_", "-")}`;
    const from = `page-banner.constants.ts BANNER_THEMES.${theme}`;
    add(`${name}.background`, values.backgroundColor!, from);
    add(`${name}.wave`, values.waveColor!, from);
    add(`${name}.icon`, classColor(values.iconColorClass!), from);
    add(`${name}.text`, classColor(values.textColorClass!), from);
    add(`${name}.picker`, values.pickerBackgroundColor!, from);
    add(`${name}.picker-hover`, values.pickerBackgroundHoverColor!, from);
  }

  // The rich text's highlight themes, which the content names (DEFAULT is the page banner's theme, or magenta).
  const map = /HIGHLIGHT_THEME_COLOR_MAP[^{]*\{([^}]*)\}/.exec(source.richText)?.[1] ?? "";
  for (const [, theme, className] of map.matchAll(/HIGHLIGHT_THEMES\.([A-Z_]+)\]:\s*'bg-([a-z]+-\d+)'/g)) add(`highlight.${theme!.toLowerCase()}`, classColor(`bg-${className}`), "rich-text.tsx HIGHLIGHT_THEME_COLOR_MAP");
  const fallback = /\?\?\s*'bg-([a-z]+-\d+)'/.exec(source.richText)?.[1];
  if (fallback) add("highlight.default", classColor(`bg-${fallback}`), "rich-text.tsx, the theme DEFAULT falls back to");

  // tailwind.config.ts: fonts, spacing, radius, shadows, breakpoints, max widths.
  const groups: [string, string, Record<string, string>][] = [
    ["font", "fontFamily", tw.fontFamily!],
    ["spacing", "spacing", tw.spacing!],
    ["radius", "borderRadius", tw.borderRadius!],
    ["shadow", "shadows", tw.shadows!],
    ["breakpoint", "breakpoints", tw.breakpoints!],
    ["max-width", "maxWidth", tw.maxWidth!],
  ];
  for (const [group, from, values] of groups) for (const [name, value] of Object.entries(values)) add(`${group}.${name.replace("/", "-")}`, value, `tailwind.config.ts ${from}["${name}"]`);

  // The plugin's classes: the type scale, and the button and link classes.
  const theme = tw.default.theme;
  const lookup = (path: string): unknown => path.split(".").reduce<unknown>((at, part) => (at as Record<string, unknown> | undefined)?.[part], { ...theme, ...theme.extend, colors: theme.colors });
  const utilities: Css = {};
  const components: Css = {};
  for (const plugin of tw.default.plugins) {
    plugin.handler?.({
      addUtilities: (css: Css) => Object.assign(utilities, css),
      addComponents: (css: Css) => Object.assign(components, css),
      addBase: () => {},
      matchUtilities: () => {},
      theme: (path: string) => lookup(path) ?? {},
    });
  }
  const TYPE = /^\.(badge-text|body|headlines|eyebrow|display|cta-text)/;
  const property = (camel: string) => camel.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
  const values: { value: string; from: string }[] = [];
  for (const [selector, rules] of Object.entries(utilities)) {
    if (!TYPE.test(selector)) continue;
    const style = selector.slice(1);
    const desktop = ((rules as Css)["@screen md"] ?? {}) as Css;
    for (const [name, value] of Object.entries(rules as Css)) {
      if (typeof value !== "string") continue;
      const md = typeof desktop[name] === "string" ? String(desktop[name]).trim() : undefined;
      add(`type.${style}.${property(name)}`, value.trim(), `tailwind.config.ts ${selector}`, md !== undefined && md !== value.trim() ? md : undefined);
    }
  }
  // The button and link classes are drawn by components; every value they use has to be a token's.
  const collect = (css: unknown, from: string) => {
    for (const [name, value] of Object.entries(css as Css)) {
      if (typeof value === "string") values.push({ value: value.trim(), from: `${from} ${property(name)}` });
      else if (value && typeof value === "object") collect(value, name.startsWith("&") || name.startsWith("@") ? `${from} ${name}` : from);
    }
  };
  for (const [selector, css] of Object.entries(components)) collect(css, `tailwind.config.ts ${selector}`);
  for (const selector of [".link", ".outline-focus"]) collect(utilities[selector], `tailwind.config.ts ${selector}`);

  // globals.css: the header's height, the heading mapping and the font files.
  const headerHeight = /--header-height:\s*([^;]+);/.exec(source.globals)?.[1];
  if (headerHeight) add("size.header-height", headerHeight.trim(), "globals.css --header-height");
  const sourceHeadings = Object.fromEntries([...source.globals.matchAll(/\b(h[1-6])\s*\{\s*@apply\s+([\w-]+);/g)].map(([, tag, style]) => [tag!, style!]));
  const fonts = [...source.globals.matchAll(/@font-face\s*\{([^}]*)\}/g)].map(([, body]) => ({
    family: /font-family:\s*'([^']+)'/.exec(body!)?.[1] ?? "",
    weight: Number(/font-weight:\s*(\d+)/.exec(body!)?.[1]),
    style: /font-style:\s*(\w+)/.exec(body!)?.[1] ?? "normal",
    files: [...body!.matchAll(/url\('\/static\/fonts\/([^']+)'\)/g)].map(([, path]) => path!),
  }));

  // rich-text.module.css: Quill's sizes are type styles' sizes.
  for (const [, size, style] of source.richTextCss.matchAll(/\.ql-size-(small|large|huge)\)\s*\{\s*@apply\s+([\w-]+);/g)) {
    const of = tokens.find((token) => token.name === `type.${style}.font-size`);
    if (of) add(`text.${size}`, of.value, `rich-text.module.css .ql-size-${size} (${style})`, of.md);
  }

  // design-tokens.builder.ts offers Builder's editors these, by these names: they have to be ours too.
  if (!/getDeepEntries\(UI_COLORS\)/.test(source.builder) || !/getEntries\(spacing\)/.test(source.builder) || !/getEntries\(borderRadius\)/.test(source.builder) || !/fontFamily\.sans/.test(source.builder)) {
    throw new Error("design-tokens.builder.ts no longer offers what this audit expects (UI_COLORS and BASE_COLORS, spacing, borderRadius, fontFamily.sans): read it again.");
  }
  return { tokens, headings: sourceHeadings, fonts, values };
}

const compact = (value: Value) => String(value).trim().replace(/\s+/g, " ").replace(/\s*([(),/])\s*/g, "$1").toLowerCase();
const hexes = (value: string) => value.replace(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/gi, (color) => {
  const rgb = parseColor(color);
  return rgb ? `rgba(${[rgb.r, rgb.g, rgb.b].map((channel) => Math.round(channel * 255)).join(",")},${Math.round(rgb.a * 1000) / 1000})` : color;
});
/** Two values are the same when they are, written alike: colors in any syntax, spaces and case aside. */
export const same = (a: Value, b: Value) => compact(hexes(String(a))) === compact(hexes(String(b)));

/** Values the button and link classes use that aren't design values: keywords, a mask, a transition. */
const NOT_DESIGN = /^(none|0|solid|dashed|underline|pointer|grid|center|fit-content|transparent|uppercase|inline-block|no-repeat|center center|contain|""|from-font|1px solid|1px|0\.75em|currentColor|1|content)$|^(url|translateX)\(|ease-in-out|^calc\(-1 \* /i;

export async function audit() {
  const source = await readSource();
  const here = config.tokens;
  const md = config.tokensAt.md ?? {};
  const missing: string[] = [];
  const differing: string[] = [];
  const deliberate: string[] = [];
  let checked = 0;
  for (const token of source.tokens) {
    checked++;
    const ours = here[token.name];
    if (ours === undefined) {
      missing.push(`${token.name}: ${token.value} (${token.from})`);
      continue;
    }
    const oursMd = md[token.name] ?? ours;
    const ok = same(ours, token.value) && same(oursMd, token.md ?? token.value);
    if (ok) continue;
    const line = `${token.name}: here ${ours}${oursMd !== ours ? ` (md ${oursMd})` : ""}, live ${token.value}${token.md !== undefined ? ` (md ${token.md})` : ""} (${token.from})`;
    if (DELIBERATE[token.name]) deliberate.push(`${line}: ${DELIBERATE[token.name]}`);
    else differing.push(line);
  }
  for (const [tag, style] of Object.entries(source.headings)) {
    checked++;
    if (headings[tag as keyof typeof headings] !== style) differing.push(`heading ${tag}: here ${headings[tag as keyof typeof headings] ?? "none"}, live ${style} (globals.css)`);
  }
  for (const face of source.fonts) {
    checked++;
    const ours = fontFaces.find((each) => each.family === face.family && each.weight === face.weight && each.style === face.style);
    if (!ours) missing.push(`@font-face ${face.family} ${face.weight} ${face.style} (globals.css)`);
    else if (ours.files.join() !== face.files.join()) differing.push(`@font-face ${face.family} ${face.weight} ${face.style}: here ${ours.files.join(", ")}, live ${face.files.join(", ")}`);
  }
  const values = new Set(Object.values(here).map((value) => compact(hexes(String(value)))));
  const unmatched = new Map<string, string[]>();
  for (const { value, from } of source.values) {
    const plain = value.replace(/\s*!important$/, "");
    if (NOT_DESIGN.test(plain) || values.has(compact(hexes(plain)))) continue;
    // A shorthand's parts, each a keyword or a token's value: "1.5px dashed transparent".
    const parts = plain.split(/\s+(?![^(]*\))/);
    if (parts.length > 1 && parts.every((part) => NOT_DESIGN.test(part) || values.has(compact(hexes(part))))) continue;
    unmatched.set(value, [...(unmatched.get(value) ?? []), from]);
  }
  for (const [value, from] of unmatched) missing.push(`a value the button and link classes use: ${value} (${from.slice(0, 2).join("; ")}${from.length > 2 ? `; and ${from.length - 2} more` : ""})`);
  checked += source.values.length;

  const counts = new Map<string, number>();
  for (const token of source.tokens) counts.set(token.name.split(".")[0]!, (counts.get(token.name.split(".")[0]!) ?? 0) + 1);
  console.log(`Read from ${SOURCE}: ${source.tokens.length} tokens (${[...counts].map(([group, count]) => `${group} ${count}`).join(", ")}), ${Object.keys(source.headings).length} headings, ${source.fonts.length} font faces, and ${source.values.length} values in the button and link classes.`);
  for (const line of deliberate) console.log(`Deliberately different (TOK-4): ${line}`);
  for (const line of missing) console.log(`Missing here: ${line}`);
  for (const line of differing) console.log(`Different here: ${line}`);
  console.log(missing.length + differing.length === 0 ? `Clean: ${checked} checked, none missing or different.` : `${missing.length} missing and ${differing.length} different, of ${checked} checked.`);
  return missing.length + differing.length;
}

if (import.meta.main) {
  if (!existsSync(SOURCE)) {
    console.error(`The live site's code isn't at ${SOURCE}. Set CMS_APPLICATION to where it is.`);
    process.exit(2);
  }
  process.exit((await audit()) > 0 ? 1 : 0);
}
