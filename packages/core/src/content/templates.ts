import type { PageTemplate, TemplateBlock } from "../schema/config";
import type { Block } from "../schema/blocks";

/** A short id for a block made outside the editor: a template's, a duplicate's. */
export const newBlockId = (): string => `b${crypto.randomUUID().replace(/-/g, "").slice(0, 10)}`;

/** The block tree of a new page made from a template: the template's blocks, each with an id of its own. */
export function instantiateTemplate(template: Pick<PageTemplate, "blocks">, newId: () => string = newBlockId): Block[] {
  const make = (block: TemplateBlock): Block => ({
    id: newId(),
    type: block.type,
    props: JSON.parse(JSON.stringify(block.props ?? {})) as Record<string, unknown>,
    ...(block.slots ? { slots: Object.fromEntries(Object.entries(block.slots).map(([slot, children]) => [slot, children.map(make)])) } : {}),
  });
  return template.blocks.map(make);
}

/**
 * What is wrong with a page's path, if anything. A path starts with a slash, has no empty or trailing segment
 * and nothing a URL would read as a query or a fragment, and fits its page type's route.
 */
export function pathProblem(route: string, path: unknown, matches: (route: string, path: string) => boolean): string | undefined {
  if (typeof path !== "string" || path === "") return undefined;
  if (!path.startsWith("/")) return "must start with /";
  if (/[\s?#]/.test(path)) return "can't contain spaces, ? or #";
  if (path.includes("//") || (path.length > 1 && path.endsWith("/"))) return "can't have an empty part or end with /";
  return matches(route, path) ? undefined : `doesn't fit this page type's address, ${route.replace(/[:*](\w+)/g, "<$1>")}`;
}
