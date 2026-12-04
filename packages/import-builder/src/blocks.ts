import { breakpointsOf, HIDDEN_PROPERTY, type AnyField, type Block, type CmsConfig } from "@cms/core";
import { builderOptions, isElement, isRecord, type BuilderElement, referencesIn, isReference } from "./builder";
import { BOX, MISSING_SYMBOL, type GeneratedMapping } from "./generate";
import { colorKey } from "./palette";
import type { Converter, NoteAt, Notes } from "./transform";

/** What a symbol offers its uses: a parameter for each plain `state.x` binding inside it (MAP-5). */
export interface SymbolParams {
  /** By state key: the block and prop it binds, and that block's component. */
  byState: Map<string, { block: string; prop: string; type: string }[]>;
}

export interface BlockContext {
  config: CmsConfig;
  mapping: GeneratedMapping;
  convert: Converter;
  notes: Notes;
  /** Palette tokens by their colors (lowercased). */
  palette: ReadonlyMap<string, string>;
  /** A symbol's parameters, by its entry id; undefined when the export doesn't have it. */
  symbol(id: string): SymbolParams | undefined;
  /** Rich text from HTML, for the field it goes in; `path` is where the HTML is in the entry's source. */
  richText(html: string, field: AnyField, path: string, options?: { large?: boolean }): unknown;
  /** Inside a symbol: where its `state.x` bindings are collected as parameters. */
  bindings?: { params: { block: string; prop: string; label: string }[] };
  /** Where a note's sample says it was. */
  at: string;
  /** The entry the blocks are in. */
  entry: string;
  /** The anchors given so far in this entry. */
  anchors?: Set<string>;
  /** Components replaced by the blocks they hold, by Builder's name, with why (ImportConfig's unwrap). */
  unwrap?: Readonly<Record<string, string>>;
}

const ANCHOR = /^[A-Za-z][\w-]*$/;
const PROPERTY = /^-?[a-z][a-z-]*$/;
const UNSAFE = /[;{}<>]/;
/** Builder's breakpoints, desktop first: large is the base, medium below 1025px, small below 768px. */
const SIZES = ["small", "medium", "large"] as const;
/** The props of Builder's built-ins as the blocks they become name them. */
export const BUILT_IN_PROPS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  Text: { text: "body", annotations: "annotations" },
  Image: { image: "image" },
  "Core:Button": { text: "label", link: "to", openLinkInNewTab: "newTab" },
  "Custom Code": { code: "html" },
  Embed: { content: "html" },
};
const filled = (value: unknown) => value !== undefined && value !== null && value !== "";
/** An element's id, or one made from what it holds where it has none. */
export const blockId = (element: BuilderElement) => (typeof element.id === "string" && element.id !== "" ? element.id : `b${Bun.hash(JSON.stringify(element)).toString(16)}`);
const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`).replace(/^(webkit|moz|ms)-/, "-$1-");

/**
 * MAP-3: Builder's desktop-first styles as mobile-first ones. The base takes the smallest size's value, then each wider
 * breakpoint sets a value where it changes. Palette colors become their tokens; other values stay raw, unless a raw
 * value couldn't be one safely, which is said.
 */
export function stylesOf(responsive: Record<string, Record<string, unknown>> | undefined, ctx: Pick<BlockContext, "palette" | "notes" | "at"> & Partial<Pick<BlockContext, "config">>): Block["styles"] | undefined {
  if (!responsive) return undefined;
  // Builder's large is every width from lg up: the site's wider breakpoints (xl) are inside it.
  const names = ctx.config ? breakpointsOf(ctx.config).map((breakpoint) => breakpoint.name) : [];
  const wider = names.includes("lg") ? names.slice(names.indexOf("lg") + 1) : [];
  const properties = new Set(SIZES.flatMap((size) => Object.keys(responsive[size] ?? {})));
  const out: Record<string, Record<string, { token: string } | { raw: string }>> = {};
  const set = (condition: string, property: string, value: string) => {
    const color = ctx.palette.get(colorKey(value));
    (out[condition] ??= {})[property] = color ? { token: color } : { raw: value.trim() };
  };
  for (const name of properties) {
    const property = kebab(name);
    if (!PROPERTY.test(property)) {
      ctx.notes.add("style.property", "lossy", "style properties that aren't CSS property names, dropped", `${ctx.at}: ${name}`);
      continue;
    }
    const at = (size: (typeof SIZES)[number]) => {
      const raw = responsive[size]?.[name];
      return raw === undefined || raw === null || raw === "" ? undefined : String(raw);
    };
    const large = at("large");
    const medium = at("medium") ?? large;
    const small = at("small") ?? medium;
    const values = [small, medium, large];
    if (values.some((value) => value !== undefined && UNSAFE.test(value))) {
      ctx.notes.add("style.value", "lossy", "style values that couldn't be written safely, dropped", `${ctx.at}: ${property}`);
      continue;
    }
    // Hidden at a size is hidden for that size's range alone (HIDDEN_PROPERTY): undoing display: none above it with
    // "unset" would make any element inline. Another display is written where it changes.
    if (property === "display") {
      let shown: string | undefined;
      for (const [condition, value] of [["", small], ["md", medium], ["lg", large]] as const) {
        if (value === "none") for (const at of condition === "lg" ? [condition, ...wider] : [condition]) (out[at] ??= {})[HIDDEN_PROPERTY] = { raw: "true" };
        else if (value !== undefined && value !== shown) set(condition, property, (shown = value));
      }
      continue;
    }
    // A value only the smaller sizes have is undone where the larger ones begin.
    if (small !== undefined) set("", property, small);
    if (medium !== small) set("md", property, medium ?? "unset");
    if (large !== medium) set("lg", property, large ?? "unset");
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * The plain state key a binding reads, as Builder writes it (`state.title`) or as it compiled it
 * (`var _virtual_index=state.title;return _virtual_index`); undefined for any other expression.
 */
export function stateKey(expression: string): string | undefined {
  return (/^\s*state\.([\w$]+)\s*;?\s*$/.exec(expression) ?? /^\s*var\s+([\w$]+)\s*=\s*state\.([\w$]+)\s*;\s*return\s+\1\s*;?\s*$/.exec(expression)?.slice(1))?.at(-1);
}

/** MAP-2: Builder's elements as blocks, ids kept. The tracking pixel goes. */
export function blocksOf(elements: readonly unknown[], ctx: BlockContext): Block[] {
  return elements.flatMap((element) => {
    const name = isElement(element) ? element.component?.name : undefined;
    const why = name ? ctx.unwrap?.[name] : undefined;
    if (!isElement(element) || !name || why === undefined) {
      const block = blockOf(element, ctx);
      return block ? [block] : [];
    }
    const id = blockId(element);
    const inside = blocksOf(element.children ?? [], ctx);
    const where: NoteAt = { entry: ctx.entry, path: id };
    if (inside.length === 0) ctx.notes.add(`unwrapped.empty.${name}`, "folded", `${name} blocks that held nothing, left out: ${why}`, `${ctx.at} ${id}`, where);
    else ctx.notes.add(`unwrapped.${name}`, "folded", `${name} blocks, replaced by the blocks they held: ${why}`, `${ctx.at} ${id}`, where);
    if (element.responsiveStyles && Object.keys(element.responsiveStyles).length > 0) ctx.notes.add(`unwrapped.styles.${name}`, "lossy", `${name} blocks' own styles, dropped with them`, `${ctx.at} ${id}`, where);
    return inside;
  });
}

function blockOf(given: unknown, ctx: BlockContext): Block | undefined {
  if (!isElement(given)) return undefined;
  const element = given as BuilderElement & { animations?: unknown; code?: unknown; repeat?: unknown; class?: unknown };
  const id = blockId(element);
  if (id.startsWith("builder-pixel")) return undefined;
  const at = `${ctx.at} ${id}`;
  const name = element.component?.name ?? "";
  const options = element.component?.options ?? {};
  const where = (path: string): NoteAt => ({ entry: ctx.entry, path });
  // A note about the block itself, as against one of its options, says that all of it is gone.
  const lose = (key: string, about: string, all = false) => ctx.notes.add(key, "lossy", about, at, all ? where(id) : undefined);

  // MAP-6: what a block does rather than holds.
  if (element.animations) lose("block.animations", "block animations, dropped");
  if (element.repeat) lose("block.repeat", "blocks repeated over data, kept once");
  if (element.class) lose("block.class", "block classes, dropped");
  if (element.code) lose("block.code", "block code (bindings compiled by Builder), dropped");

  if (name === "Symbol") return instanceOf(id, options, ctx, at, where);
  const type = ctx.mapping.components[name];
  const def = type ? ctx.config.components.get(type) : undefined;
  if (!type || !def) {
    // OWN-6: a component the mapping knows that a schema kept by hand no longer has is said by name.
    if (type) ctx.notes.add(`component.gone.${type}`, "unmapped", `blocks of "${type}", a component the config doesn't have, left out`, at, where(id));
    else lose("block.unmapped", "blocks of components the schema doesn't have, dropped", true);
    return undefined;
  }
  const props: Record<string, unknown> = {};
  const slots: Record<string, Block[]> = {};
  const renamed = Object.fromEntries(Object.entries(ctx.mapping.renamed[name] ?? {}).map(([builder, cms]) => [cms, builder]));
  // A component the export registers under a built-in's name is that component, with its own inputs.
  const builtIn = type === name ? undefined : BUILT_IN_PROPS[name];
  const sourceOf = (prop: string) => (builtIn ? Object.entries(builtIn).find(([, to]) => to === prop)?.[0] : (renamed[prop] ?? prop));

  const inJson = ctx.mapping.jsonRefs?.[name] ?? {};
  const consumed = new Set<string>();
  for (const [prop, field] of Object.entries(def.props)) {
    // A list of the references inside a JSON input is read from that input (SAFE-12).
    const key = inJson[prop] ?? sourceOf(prop);
    if (key === undefined) continue;
    consumed.add(key);
    let raw = inJson[prop] ? referencesIn(options[key]) : options[key];
    if (field.kind === "link" && (isRecord(raw) || (typeof raw === "string" && raw.trim() !== ""))) {
      const value = ctx.convert.value(field, raw, `${id}.${key}`);
      if (value !== undefined) props[prop] = value;
    }
    else if (field.kind === "richText" && typeof raw === "string") {
      const doc = ctx.richText(raw, field, `${id}.${key}`, { large: name === "Text" && storesType(element) });
      if (doc !== undefined) props[prop] = doc;
    } else {
      const value = ctx.convert.value(field, raw, `${id}.${key}`);
      if (value !== undefined) props[prop] = value;
    }
  }
  builderOptions.set(props, options);
  // LINK-1: a link's href inside stored HTML, as the site's path.
  if ((name === "Custom Code" || name === "Embed") && typeof props.html === "string") props.html = ctx.convert.html(props.html);
  // Blocks inside an option that isn't a slot have no place here (generate reports the field, SAFE-12): each is said,
  // with every block inside it, so the round trip finds a note for it (TEST-5).
  for (const [key, raw] of Object.entries(options)) {
    // Columns' columns are its slots' boxes, below (HOME-2): their blocks are kept, not dropped.
    if (key in def.slots || (name === "Columns" && key === "columns")) continue;
    for (const inner of elementsIn(raw)) ctx.notes.add("blocks.nested-dropped", "lossy", "blocks inside a component's options, which have no place here, dropped", `${at}: ${key}`, where(inner));
  }
  // Builder's image keeps its alt text and size beside the address.
  if (name === "Image" && isRecord(props.image)) {
    const image = props.image as Record<string, unknown>;
    if (typeof options.altText === "string" && options.altText) image.alt = options.altText;
    if (!("asset" in image)) {
      if (typeof options.width === "number") image.width = options.width;
      if (typeof options.height === "number") image.height = options.height;
    }
  }
  const linkProp = Object.entries(def.props).find(([, field]) => field.kind === "link")?.[0];
  // MAP-5: inside a symbol, a prop bound to plain state is one of its parameters; any other binding is said. An element's
  // own link (its href) is its component's link.
  for (const [path, expression] of Object.entries(isRecord(element.bindings) ? element.bindings : {})) {
    const state = typeof expression === "string" ? stateKey(expression) : undefined;
    const option = path.startsWith("component.options.") ? path.slice("component.options.".length) : undefined;
    const prop = option ? (builtIn?.[option] ?? Object.entries(ctx.mapping.renamed[name] ?? {}).find(([builder]) => builder === option)?.[1] ?? option) : path === "href" || path === "linkUrl" ? linkProp : undefined;
    if (ctx.bindings && state && prop && prop in def.props) ctx.bindings.params.push({ block: id, prop, label: state });
    else lose("binding.expression", "bindings to anything but a symbol's plain state, dropped");
  }
  // A block whose component needs a prop it doesn't have would make the whole page invalid: it goes, and is said.
  const missing = Object.entries(def.props).filter(([prop, field]) => field.options.required && props[prop] === undefined && field.options.default === undefined);
  if (missing.length > 0 && type !== name) {
    lose(`block.empty.${name}`, `${name} blocks with nothing to show (no ${missing.map(([prop]) => prop).join(", ")}), dropped`, true);
    return undefined;
  }

  if (name === "Columns" && Array.isArray(options.columns)) {
    const columns = options.columns as { blocks?: unknown[]; width?: unknown }[];
    props.columns = columns.length;
    // Each column's width, in percent, as Builder shares the row out, and where the row stacks (HOME-2).
    const widths = columns.map((column) => (typeof column.width === "number" && column.width > 0 ? column.width : undefined));
    if ("widths" in def.props && widths.length > 0 && widths.every((width) => width !== undefined)) props.widths = widths;
    if ("stackAt" in def.props && ["tablet", "mobile", "never"].includes(options.stackColumnsAt as string)) {
      props.stackAt = options.stackColumnsAt;
      consumed.add("stackColumnsAt");
    }
    // Builder's columns are 20 px apart unless the block says otherwise.
    if (props.space === undefined && "space" in def.props) props.space = 20;
    slots.children = columns.map((column, index) => ({ id: `${id}-${index}`, type: BOX, props: {}, slots: { children: blocksOf(column.blocks ?? [], ctx) } }));
    for (const [index, column] of columns.entries()) for (const [key, value] of Object.entries(column)) if (key !== "blocks" && !(key === "width" && props.widths) && filled(value)) ctx.notes.add("option.dropped.Columns", "legacy", "options of Columns the schema has no prop for, dropped", `${at}: columns[${index}].${key}`, where(`${id}.columns[${index}].${key}`));
  } else {
    for (const slot of Object.keys(def.slots)) {
      const children = slot === "children" ? element.children : options[slot];
      // Builder keeps a slot's blocks as a list, or as { blocks: [...] } (an A/B test's variants do): both are the slot's (TEST-5).
    const list = Array.isArray(children) ? children : isRecord(children) && Array.isArray(children.blocks) ? children.blocks : undefined;
    if (list) slots[slot] = blocksOf(list, ctx);
    }
    if (!("children" in def.slots) && element.children?.length) ctx.notes.add("block.children", "lossy", "children of blocks whose component takes none, dropped", at, where(`${id}.children`));
  }
  // LEGACY-1: what no prop or slot took is dropped, and counted.
  for (const [key, value] of Object.entries(options)) {
    const used = builtIn ? (key in builtIn && builtIn[key]! in def.props) || (name === "Columns" && key === "columns") : consumed.has(key) || key in def.slots;
    if (used || !filled(value)) continue;
    ctx.notes.add(`option.dropped.${name}`, "legacy", `options of ${name} the schema has no prop for, dropped`, `${at}: ${key}`, where(`${id}.${key}`));
  }

  const block: Block = { id, type, props };
  if (Object.keys(slots).length > 0) block.slots = slots;
  // The element it is drawn as, where the component offers a choice; and its anchor.
  if (element.tagName && element.tagName !== "div") {
    if (def.elements?.includes(element.tagName)) props.element = element.tagName;
    // A link is drawn as one where the component has a link.
    else if (element.tagName !== "a" || !linkProp) lose("block.tag", "elements drawn as a tag their component doesn't offer, drawn as its own");
  }
  const properties = isRecord(element.properties) ? element.properties : {};
  if (typeof properties.id === "string" && properties.id) {
    if (!ANCHOR.test(properties.id)) lose("block.anchor", "ids that can't be anchors, dropped");
    else if (ctx.anchors?.has(properties.id)) lose("block.anchor-repeated", "ids another block of the page already has, dropped (the first keeps it)");
    else {
      block.anchor = properties.id;
      ctx.anchors?.add(properties.id);
    }
  }
  const href = element.linkUrl || (typeof properties.href === "string" && properties.href ? properties.href : undefined);
  if (Object.keys(properties).some((key) => key !== "id" && !(key === "href" && linkProp))) lose("block.properties", "HTML attributes on blocks (other than an id, or a link's href), dropped");
  if (href) {
    if (linkProp && props[linkProp] === undefined) {
      const value = ctx.convert.value(def.props[linkProp]!, href, `${id}.href`);
      if (value !== undefined) props[linkProp] = value;
    }
    else lose("block.link", "links on blocks whose component has no link, dropped");
  }
  const styles = stylesOf(element.responsiveStyles, { ...ctx, at });
  if (styles) block.styles = styles;
  return block;
}

/** The ids of every Builder element inside a value, at any depth, the elements' own children and options included. */
function elementsIn(value: unknown, into: string[] = []): string[] {
  if (Array.isArray(value)) for (const item of value) elementsIn(item, into);
  // A reference's copy of its entry is a snapshot, not blocks of this one.
  else if (isRecord(value) && !isReference(value)) {
    if (isElement(value) && typeof value.id === "string") into.push(value.id);
    for (const inner of Object.values(value)) elementsIn(inner, into);
  }
  return into;
}

/** MAP-5: a use of a symbol, as an instance of its fragment, with the values it gives the symbol's state as overrides. */
function instanceOf(id: string, options: Record<string, unknown>, ctx: BlockContext, at: string, where: (path: string) => NoteAt): Block {
  const symbol = isRecord(options.symbol) ? options.symbol : {};
  const entry = typeof symbol.entry === "string" ? symbol.entry : undefined;
  const params = entry ? ctx.symbol(entry) : undefined;
  if (!entry || !params) {
    ctx.notes.add("symbol.missing", "lossy", "uses of symbols the export doesn't have, kept as a block that says so", at, where(id));
    return { id, type: MISSING_SYMBOL, props: entry ? { symbol: entry } : {} };
  }
  if (symbol.content !== undefined && symbol.content !== null) ctx.notes.add("symbol.inline-copy", "lossy", "symbol uses carrying a copy of the symbol: the symbol itself is used", at, where(`${id}.symbol.content`));
  for (const [key, value] of Object.entries(options)) if (key !== "symbol" && filled(value)) ctx.notes.add("option.dropped.Symbol", "legacy", "options of Symbol the schema has no prop for, dropped", `${at}: ${key}`, where(`${id}.${key}`));
  for (const [key, value] of Object.entries(symbol)) if (!["entry", "data", "content"].includes(key) && filled(value)) ctx.notes.add("symbol.settings", "lossy", "settings of symbol uses (its model, inline or dynamic), dropped: the fragment is placed as it is", `${at}: ${key}`, where(`${id}.symbol.${key}`));
  const overrides: Record<string, { type: string; props: Record<string, unknown> }> = {};
  for (const [key, raw] of Object.entries(isRecord(symbol.data) ? symbol.data : {})) {
    // A state key may be bound in several places: the value goes to each (SAFE-12).
    const bound = (params.byState.get(key) ?? []).map((param) => ({ param, field: ctx.config.components.get(param.type)?.props[param.prop] })).filter((each) => each.field !== undefined);
    if (bound.length === 0) {
      ctx.notes.add("symbol.state-unused", "lossy", "values symbol uses give that no binding inside reads, dropped", `${at}: ${key}`, where(`${id}.symbol.data.${key}`));
      continue;
    }
    for (const { param, field } of bound) {
      const value = field!.kind === "richText" && typeof raw === "string" ? ctx.richText(raw, field!, `${id}.symbol.data.${key}`) : ctx.convert.value(field!, raw, `${id}.symbol.data.${key}`);
      if (value === undefined) continue;
      (overrides[param.block] ??= { type: param.type, props: {} }).props[param.prop] = value;
    }
  }
  return { id, type: "Fragment", props: { fragment: entry, ...(Object.keys(overrides).length > 0 ? { overrides } : {}) } };
}

/**
 * Whether a block stores a type size or line height of its own, at any size. Live's Text draws its paragraphs and list
 * items large (rich-text.module.css, .richTextLarge) whatever the block stores, which reaches only bare text and headings.
 */
function storesType(element: { responsiveStyles?: unknown }): boolean {
  const responsive = isRecord(element.responsiveStyles) ? element.responsiveStyles : {};
  return Object.values(responsive).some((styles) => isRecord(styles) && (styles.fontSize !== undefined || styles.lineHeight !== undefined));
}

