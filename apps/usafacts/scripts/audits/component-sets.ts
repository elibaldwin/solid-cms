import { FRAGMENT, walkBlocks, type Block } from "@cms/core";

// The components a page is drawn from, for the render sweep (COVER-4) and the sample (SIDE-1). A page's set is every
// block type in its tree, slots included, and the fragments it places followed into their own blocks.

export type Fragments = ReadonlyMap<string, readonly Block[]>;

/** Every component a block tree uses, the fragments it places included (each followed once, so a cycle ends). */
export function componentsOf(blocks: readonly Block[], fragments: Fragments, seen: Set<string> = new Set()): Set<string> {
  const found = new Set<string>();
  for (const block of walkBlocks(blocks)) {
    found.add(block.type);
    const id = block.type === FRAGMENT ? block.props.fragment : undefined;
    if (typeof id !== "string" || seen.has(id)) continue;
    seen.add(id);
    const inner = fragments.get(id);
    if (inner) for (const name of componentsOf(inner, fragments, seen)) found.add(name);
  }
  return found;
}

/** The fragments a block tree places, and those they place in turn. */
export function fragmentsPlaced(blocks: readonly Block[], fragments: Fragments, seen: Set<string> = new Set()): Set<string> {
  for (const block of walkBlocks(blocks)) {
    const id = block.type === FRAGMENT ? block.props.fragment : undefined;
    if (typeof id !== "string" || seen.has(id)) continue;
    seen.add(id);
    fragmentsPlaced(fragments.get(id) ?? [], fragments, seen);
  }
  return seen;
}

export const setKey = (components: Iterable<string>) => [...components].sort().join(" + ");

export interface PageSet {
  type: string;
  path: string;
  components: ReadonlySet<string>;
}

export interface SetGroup {
  type: string;
  components: string[];
  /** The pages of this type with exactly this set. */
  pages: number;
  /** The one the sweep requests: the first path, in code-point order. */
  path: string;
}

/** One group per page type and distinct set, the commonest first within a type. */
export function groupBySet(pages: Iterable<PageSet>): SetGroup[] {
  const groups = new Map<string, SetGroup>();
  for (const page of pages) {
    const key = `${page.type}\n${setKey(page.components)}`;
    const group = groups.get(key);
    if (!group) groups.set(key, { type: page.type, components: [...page.components].sort(), pages: 1, path: page.path });
    else {
      group.pages++;
      if (page.path < group.path) group.path = page.path;
    }
  }
  return [...groups.values()].sort((a, b) => (a.type === b.type ? b.pages - a.pages || (a.path < b.path ? -1 : 1) : a.type < b.type ? -1 : 1));
}

export type HostKind = "script src" | "iframe src" | "inline script";

/** The hosts a piece of stored HTML would load from: its scripts' and iframes' sources, and addresses inside its scripts. */
export function hostsInHtml(html: string): { host: string; kind: HostKind }[] {
  const found = new Map<string, { host: string; kind: HostKind }>();
  const add = (url: string, kind: HostKind) => {
    const host = hostOf(url);
    if (host) found.set(`${kind} ${host}`, { host, kind });
  };
  for (const match of html.matchAll(/<(script|iframe)\b([^>]*)>([\s\S]*?)(?:<\/\1\s*>|$)/gi)) {
    const tag = match[1]!.toLowerCase();
    const src = /\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(match[2]!);
    const value = src?.[1] ?? src?.[2] ?? src?.[3];
    if (value) add(value, tag === "script" ? "script src" : "iframe src");
    if (tag === "script") for (const url of match[3]!.matchAll(/(?:https?:)?\/\/[a-z0-9.-]+\.[a-z]{2,}(?::\d+)?/gi)) add(url[0], "inline script");
  }
  return [...found.values()];
}

function hostOf(url: string): string | undefined {
  const trimmed = url.trim();
  if (!/^(https?:)?\/\//i.test(trimmed)) return undefined;
  try {
    return new URL(trimmed.startsWith("//") ? `https:${trimmed}` : trimmed).host.toLowerCase();
  } catch {
    return undefined;
  }
}

/** Every string a block's props hold, however deep: where stored HTML and embed code live. */
export function* propStrings(blocks: readonly Block[]): Generator<string> {
  const visit = function* (value: unknown): Generator<string> {
    if (typeof value === "string") yield value;
    else if (Array.isArray(value)) for (const item of value) yield* visit(item);
    else if (value && typeof value === "object") for (const item of Object.values(value)) yield* visit(item);
  };
  for (const block of walkBlocks(blocks)) yield* visit(block.props);
}
