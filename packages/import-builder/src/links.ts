import { normalizePath } from "./builder";

/** A host written without its scheme, at the start of an address: "www.bea.gov/data", "usafacts.org/methodology/". */
const DOMAIN = /^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(\/|\?|#|:|$)/i;

/** LINK-3: the site's own hosts, declared once in the app's import settings, and the redirects the import registers. */
export interface SiteOptions {
  /** The site's hosts: a link to them is a link within the site ("usafacts.org", "www.usafacts.org"). */
  hosts: readonly string[];
  /** Builder's preview hosts: links to them are editing mistakes, rewritten as the site's and listed. */
  previewHosts?: readonly string[];
  /** The redirects the import registers, from path to path, followed to find a link's page. */
  redirects?: ReadonlyMap<string, string>;
}

/** LINK-4: what the import rewrote, for the report. */
export interface LinkReport {
  /** Links in link fields that became internal links to their entries. */
  toEntry: number;
  /** Links that became paths from the root. */
  toPath: number;
  /** Rewritten paths that lead to neither a page nor a redirect in the import, with how many links lead there. */
  nowhere: { path: string; links: number }[];
  /** Links to Builder's preview hosts, by path. */
  preview: { path: string; links: number }[];
}

type Kind = "entry" | "path";
interface Rewrite {
  kind: Kind;
  path: string;
  nowhere: boolean;
  preview: boolean;
}

/** Reads a redirects file of "from,to" lines (REDIR-1's format), its header line skipped. */
export function parseRedirects(text: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const line of text.split(/\r?\n/)) {
    const [from, to] = line.split(",").map((part) => part?.trim());
    if (!from || !to || !from.startsWith("/")) continue;
    out.set(normalizePath(from), to);
  }
  return out;
}

/**
 * LINK-1 to LINK-4: links to the site's own hosts, as the site's paths. Counted per entry, so an entry transformed again
 * (one that waited for a reference) is counted once.
 */
export function siteLinks(options: SiteOptions, pageAt: (path: string) => { id: string } | undefined) {
  const hosts = new Set(options.hosts.map((host) => host.toLowerCase()));
  const preview = new Set((options.previewHosts ?? []).map((host) => host.toLowerCase()));
  const redirects = options.redirects ?? new Map<string, string>();
  const byEntry = new Map<string, Rewrite[]>();
  let current: Rewrite[] | undefined;
  let pagePath: string | undefined;

  /**
   * A relative address in a page's content, as the live site resolves it: against the page's address, which there ends
   * with a slash ("../../state/washington-dc" on /answers/q/country/us is /answers/q/state/washington-dc). Here a
   * page's path has none, so it is written from the root. Elsewhere (a fragment's, a data entry's) it stays as it is.
   */
  const fromRoot = (address: string): string => {
    const trimmed = address.trim();
    // Not a path: a scheme, the root, an anchor or a query; a host written without its scheme ("www.bea.gov/…"); or
    // text with spaces in it, which is no address at all.
    if (!pagePath || trimmed === "" || /^([a-z][a-z0-9+.-]*:|\/|#|\?)/i.test(trimmed) || DOMAIN.test(trimmed) || /\s/.test(trimmed)) return address;
    const url = new URL(trimmed, `https://site.invalid${pagePath === "/" ? "/" : `${pagePath}/`}`);
    return url.pathname + url.search + url.hash;
  };

  /** The path an address on the site's hosts leads to, its query and fragment kept; undefined for any other address. */
  const pathOf = (address: string): { path: string; pathname: string; preview: boolean } | undefined => {
    // An address written without its scheme ("usafacts.org/methodology/") is one all the same.
    const trimmed = DOMAIN.test(address.trim()) ? `https://${address.trim()}` : address.trim();
    if (!/^(https?:)?\/\/\S+$/i.test(trimmed)) return undefined;
    let url: URL;
    try {
      url = new URL(trimmed, "https://site.invalid");
    } catch {
      return undefined;
    }
    const host = url.hostname.toLowerCase();
    const isPreview = preview.has(host);
    if (!hosts.has(host) && !isPreview) return undefined;
    const pathname = url.pathname.replace(/\/{2,}/g, "/") || "/";
    return { path: pathname + url.search + url.hash, pathname, preview: isPreview };
  };

  /** The page a path leads to, its redirects followed; and whether it is a redirect the import has. */
  const resolve = (pathname: string): { page?: { id: string }; redirect: boolean } => {
    let at = normalizePath(pathname);
    for (let step = 0; step < 10; step++) {
      const page = pageAt(at);
      if (page) return { page, redirect: step > 0 };
      const next = redirects.get(at);
      if (!next) return { redirect: step > 0 };
      const target = next.startsWith("/") ? next : (pathOf(next)?.pathname ?? next);
      if (!target.startsWith("/")) return { redirect: true };
      at = normalizePath(target);
    }
    return { redirect: true };
  };

  const note = (kind: Kind, path: string, found: { page?: unknown; redirect: boolean }, isPreview: boolean) =>
    current?.push({ kind, path: path.split(/[?#]/)[0]!, nowhere: !found.page && !found.redirect, preview: isPreview });

  /** An address as a path, where it is on the site's hosts; otherwise as it was. */
  const asPath = (address: string): string => {
    const found = pathOf(address);
    if (!found) return fromRoot(address);
    note("path", found.pathname, resolve(found.pathname), found.preview);
    return found.path;
  };

  return {
    /** An entry's transform begins: what it rewrote before is forgotten. */
    begin(entry: string, page?: string) {
      current = [];
      byEntry.set(entry, current);
      pagePath = page;
    },
    path: asPath,
    /** An address in a link field: the page's entry where it leads to one (with no query or fragment), the path otherwise. */
    link(address: string): { type: "internal"; ref: string } | { type: "external"; url: string } | undefined {
      const found = pathOf(address);
      if (!found) {
        const rooted = fromRoot(address);
        return rooted === address ? undefined : { type: "external", url: rooted };
      }
      const resolved = resolve(found.pathname);
      if (resolved.page && found.path === found.pathname) {
        note("entry", found.pathname, resolved, found.preview);
        return { type: "internal", ref: resolved.page.id };
      }
      note("path", found.pathname, resolved, found.preview);
      return { type: "external", url: found.path };
    },
    /** Every href of a link inside stored HTML, as `path` has it; nothing else in the HTML. */
    html(html: string): string {
      return html.replace(/<a\b[^>]*>/gi, (tag) => tag.replace(/(\shref\s*=\s*)(["'])([^"']*)\2/i, (_whole, before: string, quote: string, href: string) => `${before}${quote}${asPath(href)}${quote}`));
    },
    /** What an address is stored as, with nothing counted (TEST-5's round trip): its path, and its page's entry. */
    expected(address: string): { path: string; ref?: string } | undefined {
      const found = pathOf(address);
      if (!found) {
        const rooted = fromRoot(address);
        return rooted === address ? undefined : { path: rooted };
      }
      const page = resolve(found.pathname).page;
      return { path: found.path, ...(page && found.path === found.pathname ? { ref: page.id } : {}) };
    },
    /** Stored HTML as the import writes it, with nothing counted. */
    expectedHtml(html: string): string {
      return html.replace(/<a\b[^>]*>/gi, (tag) => tag.replace(/(\shref\s*=\s*)(["'])([^"']*)\2/i, (_whole, before: string, quote: string, href: string) => `${before}${quote}${pathOf(href)?.path ?? href}${quote}`));
    },
    report(): LinkReport {
      const all = [...byEntry.values()].flat();
      const count = (list: Rewrite[]) => [...list.reduce((map, each) => map.set(each.path, (map.get(each.path) ?? 0) + 1), new Map<string, number>())].map(([path, links]) => ({ path, links })).sort((a, b) => b.links - a.links || a.path.localeCompare(b.path));
      return { toEntry: all.filter((each) => each.kind === "entry").length, toPath: all.filter((each) => each.kind === "path").length, nowhere: count(all.filter((each) => each.nowhere)), preview: count(all.filter((each) => each.preview)) };
    },
  };
}
export type SiteLinks = ReturnType<typeof siteLinks>;
