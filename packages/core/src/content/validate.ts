import { FRAGMENT, FRAGMENT_SEP, type Block } from "../schema/blocks";
import { styleParamField, styleParamProperty } from "./fragments";
import { isCssColor } from "../style/color";
import { pathProblem } from "./templates";
import { routeMatches, type CmsConfig } from "../schema/config";
import { validateStyles } from "../style/styles";
import { DEFAULT_HEADINGS, DESIGN_MARKS, MAX_INDENT, RICH_MARKS, RICH_NODES, isDesignMark, isLegacyValue, safeHref } from "./richtext";
import { choicesFromOf, fieldsOf, isFileField, isImageField, isQuery, isRef, isShown, itemOf, type AnyField, type FieldMap, type HeadingLevel, type RichTextNode, type RichTextStyleOptions } from "../schema/fields";

export interface Issue {
  /** Where the problem is, e.g. "price" or "blocks/b3/items.0.title". */
  path: string;
  message: string;
  /** The other entry the problem is about, to name and link to: the one already holding a unique value (UNIQUE-1). */
  entry?: { id: string; type: string; label: string };
}

export class ValidationError extends Error {
  override readonly name = "ValidationError";
  constructor(readonly issues: Issue[]) {
    super(`Validation failed: ${issues.map((issue) => `${issue.path}: ${issue.message}`).join("; ")}`);
  }
}

/** Checks by shape, not by class: a dev server can hold two copies of this module, which breaks `instanceof`. */
export const isValidationError = (error: unknown): error is ValidationError =>
  error instanceof Error && error.name === "ValidationError" && Array.isArray((error as ValidationError).issues);

type Config = Pick<CmsConfig, "types" | "components"> & Partial<Pick<CmsConfig, "tokens" | "pages" | "remoteHosts" | "richText">>;

/** Whether an address's host is one of a site's allowed hosts: an exact name, or "*.example.org" for its subdomains. */
export function hostAllowed(url: string, hosts: readonly string[]): boolean {
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return false;
  }
  return hosts.some((allowed) => (allowed.startsWith("*.") ? host.endsWith(allowed.slice(1).toLowerCase()) : host === allowed.toLowerCase()));
}
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
/** An anchor is an HTML id that reads as a word in a link: "#opening-hours". */
export const ANCHOR = /^[A-Za-z][\w-]*$/;
const isMissing = (value: unknown) => value === undefined || value === null || value === "";

const checks: Record<string, (value: unknown, field: AnyField) => string | undefined> = {
  text: (value) => (typeof value === "string" ? undefined : "must be text"),
  color: (value) => (isRecord(value) && (typeof value.token === "string" || (typeof value.raw === "string" && isCssColor(value.raw))) ? undefined : "must be a token or a CSS color"),
  number: (value) => (typeof value === "number" && Number.isFinite(value) ? undefined : "must be a number"),
  boolean: (value) => (typeof value === "boolean" ? undefined : "must be true or false"),
  date: (value) => (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? undefined : "must be a date (YYYY-MM-DD)"),
  datetime: (value) => (typeof value === "string" && !Number.isNaN(Date.parse(value)) ? undefined : "must be a date and time"),
  multiSelect: (value, field) => {
    const choices = (field as unknown as { choices: readonly string[] }).choices;
    if (!Array.isArray(value) || value.some((each) => typeof each !== "string")) return "must be a list of options";
    // Choices from other fields' entries change with them: what was chosen stays until someone removes it (INPUT-1).
    if (!choicesFromOf(field) && value.some((each) => !choices.includes(each as string))) return "holds an option that isn't allowed";
    return new Set(value).size === value.length ? undefined : "holds an option twice";
  },
  select: (value, field) =>
    choicesFromOf(field) ? (typeof value === "string" ? undefined : "must be text") : (field as unknown as { choices: readonly string[] }).choices.includes(value as string) ? undefined : "is not one of the allowed options",
  link: (value) =>
    isRecord(value) && ((value.type === "external" && typeof value.url === "string") || (value.type === "internal" && typeof value.ref === "string") || (value.type === "code" && typeof value.page === "string"))
      ? undefined
      : "must be a link",
  token: (value) => (isRecord(value) && typeof value.token === "string" ? undefined : "must be a token reference"),
  ref: (value) => (typeof value === "string" && value !== "" ? undefined : "must be a reference"),
  external: (value) => (typeof value === "string" && value !== "" ? undefined : "must be an id"),
  json: () => undefined,
};

function validateField(config: Config, field: AnyField, value: unknown, path: string, issues: Issue[]): void {
  // A query prop is computed when the page is read. Nothing is stored for it, so there is nothing to check.
  if (field.kind === "query" || field.kind === "pageQuery") {
    if (value !== undefined && value !== null) issues.push({ path, message: "is computed and can't be stored" });
    return;
  }
  if (isMissing(value)) {
    if (field.options.required && field.options.default === undefined) issues.push({ path, message: "is required" });
    return;
  }
  const nested = fieldsOf(field);
  const item = itemOf(field);
  if (nested) {
    if (!isRecord(value)) issues.push({ path, message: "must be an object" });
    else {
      validateFieldsInto(config, nested, value, `${path}.`, issues);
      // An image is a library asset or an address, and an address is a web address that is safe to load.
      if (isImageField(field) || isFileField(field)) {
        const hasUrl = typeof value.url === "string" && value.url !== "";
        const noun = isImageField(field) ? "image" : "file";
        if (!isMissing(value.asset) && hasUrl) issues.push({ path, message: `is both a library ${noun} and an address: choose one` });
        else if (hasUrl && !/^https?:\/\/[^\s"'<>]+$/i.test(value.url as string)) issues.push({ path: `${path}.url`, message: "must be a web address (http or https)" });
        else if (hasUrl && config.remoteHosts && !hostAllowed(value.url as string, config.remoteHosts)) issues.push({ path: `${path}.url`, message: `is on ${new URL(value.url as string).host}, which this site doesn't take ${noun}s from` });
        else if (field.options.required && isMissing(value.asset) && !hasUrl) issues.push({ path, message: "is required" });
      }
    }
  } else if (item) {
    if (!Array.isArray(value)) issues.push({ path, message: "must be a list" });
    else value.forEach((entry, index) => validateField(config, item, entry, `${path}.${index}`, issues));
  } else if (field.kind === "refs" && isRef(field)) {
    if (!Array.isArray(value) || value.some((id) => typeof id !== "string" || id === "")) issues.push({ path, message: "must be a list of references" });
    else if (field.min !== undefined && value.length < field.min) issues.push({ path, message: `needs at least ${field.min}` });
    else if (field.max !== undefined && value.length > field.max) issues.push({ path, message: `allows at most ${field.max}` });
  } else if (field.kind === "richText") {
    if (!isRecord(value) || value.type !== "doc" || !Array.isArray(value.content)) issues.push({ path, message: "must be a rich text document" });
    else validateRich(config, (field as AnyField & { embeds?: readonly string[] }).embeds ?? [], value.content as RichTextNode[], path, issues, (field as AnyField & { styles?: RichTextStyleOptions }).styles ?? {});
  } else if (field.kind === "blocks") {
    if (!Array.isArray(value)) issues.push({ path, message: "must be a block tree" });
    else validateBlocksInto(config, value as Block[], (field as unknown as { allow?: readonly string[] }).allow, path, new Set(), issues);
  } else {
    const message = checks[field.kind]?.(value, field) ?? tokenProblem(config, field, value);
    if (message) issues.push({ path, message });
  }
}

const validId = (id: unknown): id is string => typeof id === "string" && id !== "" && !/[:/#]/.test(id);

/** What is wrong with a table's shape (RT-4): rows of cells, a header row first and only there, and cells of inline content. */
function tableProblem(table: RichTextNode): string[] {
  const rows = table.content ?? [];
  if (rows.length === 0 || rows.some((row) => row.type !== "tableRow" || !(row.content?.length))) return ["has a table that isn't rows of cells"];
  const out: string[] = [];
  rows.forEach((row, index) => {
    const header = index === 0;
    if (row.content!.some((cell) => cell.type !== (header ? "tableHeader" : "tableCell"))) out.push(header ? "has a table whose first row isn't its header" : "has a table with a header cell below its first row");
    if (row.content!.some((cell) => (cell.content ?? []).some((inner) => inner.type !== "text" && inner.type !== "hardBreak"))) out.push("has a table cell holding more than text");
  });
  return [...new Set(out)];
}

/** Checks a rich text document: only known nodes and marks, links that can be followed safely, and embedded blocks the field allows. */
function validateRich(config: Config, embeds: readonly string[], content: readonly RichTextNode[], path: string, issues: Issue[], styles: RichTextStyleOptions = {}): void {
  const seen = new Set<string>();
  const problem = (message: string) => issues.push({ path, message });
  const headings = styles.headings ?? DEFAULT_HEADINGS;
  const walk = (node: RichTextNode) => {
    if (!isRecord(node) || !(RICH_NODES as readonly string[]).includes(node.type)) return void problem(`holds content of an unknown kind "${String((node as { type?: unknown })?.type)}"`);
    if (node.type === "text" && typeof node.text !== "string") problem("holds text that isn't text");
    if (node.type === "heading" && !headings.includes((node.attrs?.level ?? 2) as HeadingLevel)) problem(`has a heading of level ${String(node.attrs?.level)}, which this text doesn't allow`);
    if ((node.type === "paragraph" || node.type === "heading") && node.attrs?.indent !== undefined) {
      const indent = node.attrs.indent;
      if (!styles.indent) problem("is indented, which this text doesn't allow");
      else if (typeof indent !== "number" || !Number.isInteger(indent) || indent < 1 || indent > MAX_INDENT) problem(`has an indent of ${String(indent)}, which must be a whole number from 1 to ${MAX_INDENT}`);
    }
    if (node.type === "table") {
      if (!styles.tables) problem("has a table, which this text doesn't allow");
      else tableProblem(node).forEach(problem);
    }
    for (const mark of node.marks ?? []) {
      if (!(RICH_MARKS as readonly string[]).includes(mark.type)) problem(`uses unknown formatting "${mark.type}"`);
      else if (mark.type === "highlightTheme") {
        const themes = config.richText?.highlightThemes ?? {};
        if (!styles.highlights) problem("uses a highlight, which this text doesn't allow");
        else if (typeof mark.attrs?.theme !== "string" || !(mark.attrs.theme in themes)) problem(`uses highlight theme "${String(mark.attrs?.theme)}", which the site doesn't define`);
      } else if (isDesignMark(mark.type)) {
        const { option, label } = DESIGN_MARKS[mark.type];
        const group = styles[option] as string | undefined;
        const { token, legacy } = mark.attrs ?? {};
        if (!group) problem(`uses a ${label}, which this text doesn't allow`);
        else if (typeof token === "string") {
          if (config.tokens && Object.keys(config.tokens).length > 0 && !(token in config.tokens)) problem(`uses unknown token "${token}"`);
          else if (!token.startsWith(`${group}.`)) problem(`uses a ${label} that isn't a ${group} token`);
        } else if (typeof legacy !== "string" || !isLegacyValue(mark.type, legacy)) problem(`has a ${label} that is neither a token nor a valid value`);
      }
      else if (mark.type === "link") {
        const { href, ref } = mark.attrs ?? {};
        if (ref !== undefined ? typeof ref !== "string" || ref === "" : typeof href !== "string" || href === "") problem("has a link that leads nowhere");
        else if (typeof href === "string" && !safeHref(href)) problem("has a link that isn't safe to follow");
      }
    }
    if (node.type === "image" && (typeof node.attrs?.asset !== "string" || node.attrs.asset === "")) problem("has an image with no asset");
    if (node.type === "embed") {
      const block = node.attrs?.block as Block | undefined;
      if (!isRecord(block) || !validId(block.id)) return void problem("has an embedded block with an invalid id");
      if (seen.has(block.id)) problem("has two embedded blocks with the same id");
      seen.add(block.id);
      const def = config.components.get(block.type);
      if (!def) return void issues.push({ path: `${path}/${block.id}`, message: `uses unknown component "${block.type}"` });
      if (!embeds.includes(block.type)) issues.push({ path: `${path}/${block.id}`, message: `component "${block.type}" can't be embedded here` });
      validateFieldsInto(config, def.props, block.props ?? {}, `${path}/${block.id}/`, issues);
    }
    if (node.content !== undefined && !Array.isArray(node.content)) return void problem("holds content that isn't a list");
    for (const child of node.content ?? []) walk(child);
  };
  for (const node of content) walk(node);
}

function tokenProblem(config: Config, field: AnyField, value: unknown): string | undefined {
  if ((field.kind !== "token" && field.kind !== "color") || !config.tokens || Object.keys(config.tokens).length === 0) return undefined;
  const name = (value as { token?: string }).token;
  // A color field's raw value is checked as a color, above.
  if (name === undefined) return undefined;
  const group = (field as unknown as { group: string }).group;
  if (!(name in config.tokens)) return `uses unknown token "${name}"`;
  return name.startsWith(`${group}.`) ? undefined : `must be a ${group} token`;
}

function validateFieldsInto(config: Config, fields: FieldMap, data: Record<string, unknown>, prefix: string, issues: Issue[]): void {
  for (const [name, field] of Object.entries(fields)) {
    // A field the editor isn't showing can't be asked for; what it holds is still checked.
    if (!isShown(field.options.showIf, data) && isMissing(data[name])) continue;
    validateField(config, field, data[name], prefix + name, issues);
  }
  for (const name of Object.keys(data)) if (!(name in fields)) issues.push({ path: prefix + name, message: "is not a declared field" });
}

function validateBlocksInto(
  config: Config,
  blocks: readonly Block[],
  allow: readonly string[] | undefined,
  path: string,
  seen: Set<string>,
  issues: Issue[],
): void {
  for (const block of blocks) {
    const at = `${path}/${block.id}`;
    // ":" and "/" have meanings in paths and hydration keys, and "__" joins a fragment instance's id to the ids inside it.
    if (typeof block.id !== "string" || block.id === "" || block.id.includes(":") || block.id.includes("/") || block.id.includes(FRAGMENT_SEP)) {
      issues.push({ path: at, message: "has an invalid block id" });
    } else if (seen.has(block.id)) issues.push({ path: at, message: "has a duplicate block id" });
    seen.add(block.id);
    const def = config.components.get(block.type);
    if (!def) {
      issues.push({ path: at, message: `uses unknown component "${block.type}"` });
      continue;
    }
    // A fragment may go wherever what is at its top may. That takes the fragment, so the store checks it on save.
    if (allow && !allow.includes(block.type) && block.type !== FRAGMENT) issues.push({ path: at, message: `component "${block.type}" is not allowed here` });
    validateFieldsInto(config, def.props, block.props ?? {}, `${at}/`, issues);
    if (block.type === FRAGMENT) validateOverrides(config, block, `${at}/overrides`, issues);
    issues.push(...validateStyles({ tokens: config.tokens ?? {} }, block.styles, `${at}/styles`));
    if (block.variant !== undefined && !Object.hasOwn(def.variants ?? {}, block.variant)) issues.push({ path: `${at}/variant`, message: `uses unknown variant "${String(block.variant)}"` });
    if (block.anchor !== undefined) {
      if (typeof block.anchor !== "string" || !ANCHOR.test(block.anchor)) issues.push({ path: `${at}/anchor`, message: "must start with a letter, and hold only letters, digits, dashes and underscores" });
      // Block ids can't hold ":", so these keys never meet one.
      else if (seen.has(`anchor:${block.anchor}`)) issues.push({ path: `${at}/anchor`, message: `"${block.anchor}" is already another block's anchor` });
      seen.add(`anchor:${block.anchor}`);
    }
    for (const [slot, slotDef] of Object.entries(def.slots)) {
      const children = block.slots?.[slot] ?? [];
      const slotPath = `${at}/${slot}`;
      if (slotDef.min !== undefined && children.length < slotDef.min) issues.push({ path: slotPath, message: `needs at least ${slotDef.min}` });
      if (slotDef.max !== undefined && children.length > slotDef.max) issues.push({ path: slotPath, message: `allows at most ${slotDef.max}` });
      validateBlocksInto(config, children, slotDef.allow, path, seen, issues);
    }
    for (const slot of Object.keys(block.slots ?? {})) if (!(slot in def.slots)) issues.push({ path: `${at}/${slot}`, message: "is not a declared slot" });
  }
}

/** A fragment instance's parameter values: each for a prop of a known component, and valid for that prop's field. */
function validateOverrides(config: Config, block: Block, path: string, issues: Issue[]): void {
  const overrides = block.props?.overrides;
  if (overrides === undefined || overrides === null) return;
  if (!isRecord(overrides)) return void issues.push({ path, message: "must hold parameter values by block" });
  for (const [inner, given] of Object.entries(overrides)) {
    const at = `${path}/${inner}`;
    if (!isRecord(given) || typeof given.type !== "string" || !isRecord(given.props)) {
      issues.push({ path: at, message: "must name a component and its values" });
      continue;
    }
    const def = config.components.get(given.type);
    if (!def) {
      issues.push({ path: at, message: `uses unknown component "${given.type}"` });
      continue;
    }
    for (const [prop, value] of Object.entries(given.props)) {
      const field = def.props[prop] ?? styleParamField(prop);
      if (!field) issues.push({ path: `${at}/${prop}`, message: styleParamProperty(prop) ? "is not a style a fragment can offer" : "is not a declared field" });
      else if (isQuery(field) || field.kind === "pageQuery") issues.push({ path: `${at}/${prop}`, message: "is computed and can't be a parameter" });
      // A parameter left empty is not missing: the fragment's own value stands.
      else if (!isMissing(value)) validateField(config, field, value, `${at}/${prop}`, issues);
    }
  }
}

/** Checks stored entry data against its type. The same function runs on the server and in the editor. */
export function validateEntry(config: Config, typeName: string, data: Record<string, unknown>): Issue[] {
  const def = config.types.get(typeName);
  if (!def) return [{ path: "", message: `unknown type "${typeName}"` }];
  const issues: Issue[] = [];
  validateFieldsInto(config, def.fields, data, "", issues);
  const page = config.pages?.get(typeName);
  const problem = page ? pathProblem(page.route, data.path, routeMatches) : undefined;
  if (problem) issues.push({ path: "path", message: problem });
  return issues;
}

export function validateBlocks(config: Config, blocks: readonly Block[], allow?: readonly string[], path = "blocks"): Issue[] {
  const issues: Issue[] = [];
  validateBlocksInto(config, blocks, allow, path, new Set(), issues);
  return issues;
}
