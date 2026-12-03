import { followRedirect, setLinkRule } from "@cms/solid/links";

/** Addresses that wrap the one they lead to, in a parameter: Outlook's safe links. */
const WRAPPERS: readonly { host: RegExp; param: string }[] = [{ host: /(^|\.)safelinks\.protection\.outlook\.com$/i, param: "url" }];

/** Click-tracking addresses that don't say where they lead: Klaviyo's. Drawn as stored, as live draws them (SIGNUP-3). */
const TRACKING: readonly RegExp[] = [/(^|\.)klclick\d*\.com$/i];

/**
 * An address on this site in a page's stored form: the live site wrote its links with a closing slash, which a page's
 * path never has. Its query and anchor are kept.
 */
function storedForm(href: string): string {
  if (!href.startsWith("/") || href.startsWith("//")) return href;
  const at = href.search(/[?#]/);
  const path = at < 0 ? href : href.slice(0, at);
  const rest = at < 0 ? "" : href.slice(at);
  return `${path.length > 1 ? path.replace(/\/+$/, "") || "/" : path}${rest}`;
}

/**
 * Where a stored link goes on a public page (REQUIREMENTS-v7 section 2, row 4): a wrapped address leads to the one it
 * wraps; a click-tracking address is kept, as live keeps it (SIGNUP-3). An address on this site is
 * written as its page's path is stored, and one a redirect answers is drawn to where it ends (REDIR-7), so a reader
 * isn't redirected.
 */
export function publicHref(href: string | undefined): string | undefined {
  const given = href?.trim();
  // The export has links whose address is an object's name, broken on the live site too: their text is drawn.
  if (!given || given === "[object Object]") return undefined;
  let url: URL;
  try {
    url = new URL(given);
  } catch {
    // An address on another site written without its scheme ("www.bls.gov/cpi/"), which a browser would read as a
    // path on this one.
    if (/^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)*\.(gov|com|org|edu|net|us|mil|int|io)(\/|\?|#|$)/i.test(given)) return publicHref(`https://${given}`);
    return followRedirect(storedForm(given));
  }
  const wrapper = WRAPPERS.find((each) => each.host.test(url.hostname));
  if (wrapper) return publicHref(url.searchParams.get(wrapper.param) ?? undefined);
  return given;
}

const hostOf = (href: string): string | undefined => {
  try {
    return new URL(href.trim()).hostname;
  } catch {
    return undefined;
  }
};

/**
 * A source's or an agency's address as the live site writes it (ensureHttps, formatUrl): one with no scheme is on
 * another site, never a path on this one. A path, an anchor, mail and ftp stay (the import writes the site's own
 * addresses as paths).
 */
export const withScheme = (url: string): string => (/^(https?:\/\/|ftp:\/\/|mailto:|\/|#)/i.test(url.trim()) ? url.trim() : `https://${url.trim()}`);

/** Whether an address is one a public page never links to: a wrapping one. */
export const isWrappedHref = (href: string): boolean => {
  const host = hostOf(href);
  return host !== undefined && WRAPPERS.some((each) => each.host.test(host));
};

/** Whether an address is a click-tracking one, which a page links to as live does but never requests. */
export const isTrackingHref = (href: string): boolean => {
  const host = hostOf(href);
  return host !== undefined && TRACKING.some((each) => each.test(host));
};

setLinkRule(publicHref);
