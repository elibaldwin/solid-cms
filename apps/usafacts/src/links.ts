import { setLinkRule } from "@cms/solid/links";

/** Addresses that wrap the one they lead to, in a parameter: Outlook's safe links. */
const WRAPPERS: readonly { host: RegExp; param: string }[] = [{ host: /(^|\.)safelinks\.protection\.outlook\.com$/i, param: "url" }];

/** Click-tracking addresses that don't say where they lead: Klaviyo's. */
const TRACKING: readonly RegExp[] = [/(^|\.)klclick\d*\.com$/i];

/**
 * Where a stored link goes on a public page (REQUIREMENTS-v7 section 2, row 4): a wrapped address leads to the one it
 * wraps, and a click-tracking address that doesn't say where it leads draws no link. A relative address is kept.
 */
export function publicHref(href: string | undefined): string | undefined {
  const given = href?.trim();
  if (!given) return undefined;
  let url: URL;
  try {
    url = new URL(given);
  } catch {
    return given;
  }
  const wrapper = WRAPPERS.find((each) => each.host.test(url.hostname));
  if (wrapper) return publicHref(url.searchParams.get(wrapper.param) ?? undefined);
  return TRACKING.some((host) => host.test(url.hostname)) ? undefined : given;
}

/** Whether an address is one a public page never links to. */
export const isTrackingHref = (href: string): boolean => publicHref(href) !== href.trim();

setLinkRule(publicHref);
