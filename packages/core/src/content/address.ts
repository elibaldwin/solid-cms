import type { SiteRule } from "../schema/config";

export type Tidied = { ok: true; value: string } | { ok: false; message: string };

const BARE_HOST = /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}(?::\d+)?(?:[/?#]|$)/i;
const SCHEME = /^([a-z][a-z0-9+.-]*):/i;
const UNREADABLE = "Couldn't read this address. Start a web address with https:// and a page of this site with /.";

/** A path as the site writes it: one slash between parts, and the closing slash its rule says. */
function sitePath(path: string, rule: Required<SiteRule>): string {
  const at = path.search(/[?#]/);
  let bare = (at < 0 ? path : path.slice(0, at)).replace(/\/{2,}/g, "/");
  const rest = at < 0 ? "" : path.slice(at);
  if (bare.length > 1 && rule.trailingSlash === "never") bare = bare.replace(/\/+$/, "") || "/";
  // A file's address keeps its name as it is: "/report.pdf", not "/report.pdf/".
  if (rule.trailingSlash === "always" && !bare.endsWith("/") && !/\.[a-z0-9]+$/i.test(bare.split("/").at(-1) ?? "")) bare += "/";
  return bare + rest;
}

/**
 * An address as an editor means it (INPUT-7): spaces trimmed, `https://` before a bare host, an address on the site's
 * own hosts made its path (LINK-1), and the closing slash the site's rule. What can't be read as an address is said so.
 */
export function tidyAddress(input: string, site: SiteRule = {}): Tidied {
  const rule: Required<SiteRule> = { hosts: site.hosts ?? [], trailingSlash: site.trailingSlash ?? "never", timeZone: site.timeZone ?? "UTC" };
  const given = input.trim();
  if (given === "" || given.startsWith("#") || given.startsWith("?")) return { ok: true, value: given };
  if (/\s/.test(given)) return { ok: false, message: "Couldn't read this address: it has a space in it." };
  if (given.startsWith("/") && !given.startsWith("//")) return { ok: true, value: sitePath(given, rule) };
  const scheme = SCHEME.exec(given)?.[1]?.toLowerCase();
  let absolute: string;
  if (given.startsWith("//")) absolute = `https:${given}`;
  else if (BARE_HOST.test(given)) absolute = `https://${given}`;
  else if (scheme === "mailto" || scheme === "tel") return { ok: true, value: given };
  else if (scheme === "http" || scheme === "https") absolute = given;
  else if (scheme) return { ok: false, message: `Couldn't use a "${scheme}:" address. Use a web, email (mailto:) or phone (tel:) address.` };
  else return { ok: false, message: UNREADABLE };
  let url: URL;
  try {
    url = new URL(absolute);
  } catch {
    return { ok: false, message: UNREADABLE };
  }
  if (!url.hostname.includes(".") && url.hostname !== "localhost") return { ok: false, message: UNREADABLE };
  const host = url.hostname.toLowerCase();
  if (rule.hosts.some((each) => each.toLowerCase() === host)) return { ok: true, value: sitePath(`${url.pathname}${url.search}${url.hash}`, rule) };
  return { ok: true, value: absolute };
}
