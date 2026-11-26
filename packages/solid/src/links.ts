let linkRule: ((href: string) => string | undefined) | undefined;

/**
 * An app's rule for where a link may go as it is drawn: the address to link to, or none, when the text is kept and no
 * link is drawn. The stored content isn't changed. Set once, when the app's modules load, on the server and the client.
 */
export function setLinkRule(rule: ((href: string) => string | undefined) | undefined): void {
  linkRule = rule;
}

// Held on globalThis, as the host's site is, so a dev-server module reload keeps the lookup the host set.
const holder = globalThis as { __cmsRedirectEnd?: ((path: string) => string | undefined) | undefined };

/**
 * Where a redirect at a path ends, for drawing (REDIR-7). The host sets it on the server; where it isn't set (the
 * browser, the editor) links are drawn as stored, and the redirect still answers them.
 */
export function setRedirectLookup(lookup: ((path: string) => string | undefined) | undefined): void {
  holder.__cmsRedirectEnd = lookup;
}

/**
 * A link to a path on this site that a redirect answers, drawn to where the redirect ends, with the link's own query and
 * anchor kept. Any other link is as given.
 */
export function followRedirect(href: string): string {
  const lookup = holder.__cmsRedirectEnd;
  if (!lookup || !href.startsWith("/") || href.startsWith("//")) return href;
  const at = href.search(/[?#]/);
  const path = at < 0 ? href : href.slice(0, at);
  const end = lookup(path.length > 1 ? path.replace(/\/+$/, "") || "/" : path);
  if (end === undefined) return href;
  const rest = at < 0 ? "" : href.slice(at);
  const hashAt = rest.indexOf("#");
  const query = (hashAt < 0 ? rest : rest.slice(0, hashAt)).replace(/^\?/, "");
  const anchor = hashAt < 0 ? "" : rest.slice(hashAt);
  const endHashAt = end.indexOf("#");
  const [base, endAnchor] = endHashAt < 0 ? [end, ""] : [end.slice(0, endHashAt), end.slice(endHashAt)];
  const joined = query === "" ? base : `${base}${base.includes("?") ? "&" : "?"}${query}`;
  return `${joined}${endAnchor || anchor}`;
}

/** A link's address under the app's rule, to a redirect's end where one answers it. */
export const ruledHref = (href: string): string | undefined => {
  const ruled = linkRule ? linkRule(href) : href;
  return ruled === undefined ? undefined : followRedirect(ruled);
};
