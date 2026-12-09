import { FRAGMENT_TYPE, fieldsOf, humanize, labelOf, sectionOf, type AnyField, type CmsConfig, type Issue } from "@cms/core";
import { STYLE_SECTION_TITLES, STYLE_STATE_LABELS } from "../page-editor/style/titles";

export const fieldLabel = (name: string, field: AnyField | undefined) => labelOf(field, name);
export const typeLabel = (config: CmsConfig, name: string) => labelOf(config.types.get(name), name);
/** A word in the plural, in English: what a list of something is called. A word that already ends in "s" is kept. */
export function plural(words: string): string {
  return words.replace(/(\w+)$/, (word) => {
    if (/(ss|x|z|ch|sh)$/i.test(word)) return `${word}es`;
    if (/s$|data$/i.test(word)) return word;
    if (/[^aeiou]y$/i.test(word)) return `${word.slice(0, -1)}ies`;
    return `${word}s`;
  });
}
/** What a list of a type's entries is called: "Fragments", "Dishes". A singleton's one entry is named as it is. */
export const typeListLabel = (config: CmsConfig, name: string) => (config.types.get(name)?.singleton ? typeLabel(config, name) : plural(typeLabel(config, name)));
/** Where an entry is edited: a page in the page editor, a fragment in its own, anything else in its form. */
export const entryHref = (config: CmsConfig, basePath: string, type: string, id: string) =>
  config.pages.has(type) ? `${basePath}/pages/${encodeURIComponent(id)}` : type === FRAGMENT_TYPE ? `${basePath}/fragments/${encodeURIComponent(id)}` : `${basePath}/content/${type}/${encodeURIComponent(id)}`;
export const componentLabel = (config: CmsConfig, name: string) => labelOf(config.components.get(name), name);
export const slotLabel = humanize;

/** Words for a path inside a field map: "items.0.title" becomes "Items 1 › Title". */
function fieldPath(fields: Record<string, AnyField> | undefined, path: string): string {
  const parts: string[] = [];
  let current: Record<string, AnyField> | undefined = fields;
  let field: AnyField | undefined;
  for (const segment of path.split(".").filter(Boolean)) {
    if (/^\d+$/.test(segment)) {
      parts[parts.length - 1] = `${parts.at(-1) ?? "Item"} ${Number(segment) + 1}`;
      const item = field ? (field as unknown as { item?: AnyField }).item : undefined;
      current = item ? fieldsOf(item) : current;
      continue;
    }
    field = current?.[segment];
    parts.push(fieldLabel(segment, field));
    current = field ? fieldsOf(field) : undefined;
  }
  return parts.join(" › ");
}

/** Where in an entry a reference sits, in words: "Category", "Items 4 › To", or "a block" on a page. */
export function usagePlace(config: CmsConfig, usage: { type: string; path: string }): string {
  const path = usage.path.replace(/#\d+$/, "");
  if (path.startsWith("blocks/")) return "a block";
  return fieldPath(config.types.get(usage.type)?.fields, path.replaceAll("/", "."));
}

/** A stored style's place in the Style tab's words: "Style › Custom CSS › md › Hover › --q". */
function styleWhere(condition: string, property: string): string {
  const [breakpoint = "", state = ""] = (condition === "base" ? "" : condition).split(":");
  return ["Style", STYLE_SECTION_TITLES[sectionOf(property)], breakpoint, STYLE_STATE_LABELS[state] ?? state, property].filter(Boolean).join(" › ");
}

/** A field's label and its problem as one sentence: "Name is required." (round 4, s02). */
export function fieldProblem(where: string, message: string): string {
  if (!where) return message;
  return /[.?!:]$/.test(message) ? `${where} ${message}` : `${where} ${message}.`;
}

/**
 * A validation issue as a person would say it: the block or page field it is about, in the editor's own labels,
 * never the stored path. Also returns the block to select, when the issue is inside one.
 */
export function describeIssue(config: CmsConfig, type: string, issue: Issue, blockType: (id: string) => string): { where: string; block?: string } {
  const inBlock = /^blocks\/([^/]+)\/?(.*)$/.exec(issue.path);
  if (inBlock) {
    const name = blockType(inBlock[1]!);
    const style = /^styles\/([^/]*)\/(.+)$/.exec(inBlock[2] ?? "");
    const within = style ? styleWhere(style[1]!, style[2]!) : fieldPath(config.components.get(name)?.props, inBlock[2] ?? "");
    return { where: [componentLabel(config, name), within].filter(Boolean).join(" › "), block: inBlock[1]! };
  }
  return { where: fieldPath(config.types.get(type)?.fields, issue.path) };
}
