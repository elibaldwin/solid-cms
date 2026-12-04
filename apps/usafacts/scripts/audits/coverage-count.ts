// COVER-1's counting, apart from the database: which pages are fully drawn, and what blocks the rest.

export interface StoredPage {
  id: string;
  path: string;
  /** The component names its blocks use, at any depth. */
  components: readonly string[];
  /** The fragments its blocks place. */
  fragments: readonly string[];
}

export interface Coverage {
  pages: number;
  drawn: number;
  /** Each undrawn component: the pages it appears on, and those it alone keeps from being fully drawn. */
  blockers: { name: string; pages: number; only: number; example: string }[];
}

/**
 * A page is fully drawn when no undrawn component is anywhere in it, its fragments followed (and theirs). A name
 * that isn't a component (a rich text node's type) is ignored, and so is an excluded component.
 */
export function coverage(pages: readonly StoredPage[], fragments: ReadonlyMap<string, StoredPage>, undrawn: (name: string) => boolean): Coverage {
  const closed = new Map<string, Set<string>>();
  const within = (id: string, seen: Set<string>): Set<string> => {
    const done = closed.get(id);
    if (done) return done;
    const fragment = fragments.get(id);
    const names = new Set<string>(fragment?.components ?? []);
    if (fragment && !seen.has(id)) for (const inner of fragment.fragments) for (const name of within(inner, new Set([...seen, id]))) names.add(name);
    closed.set(id, names);
    return names;
  };
  const stats = new Map<string, { pages: number; only: number; example: string }>();
  let drawn = 0;
  for (const page of pages) {
    const names = new Set(page.components);
    for (const id of page.fragments) for (const name of within(id, new Set())) names.add(name);
    const missing = [...names].filter(undrawn);
    if (missing.length === 0) drawn += 1;
    for (const name of missing) {
      const stat = stats.get(name) ?? { pages: 0, only: 0, example: page.path };
      stat.pages += 1;
      if (missing.length === 1) stat.only += 1;
      stats.set(name, stat);
    }
  }
  const blockers = [...stats].map(([name, stat]) => ({ name, ...stat })).sort((a, b) => b.pages - a.pages || a.name.localeCompare(b.name));
  return { pages: pages.length, drawn, blockers };
}
