let linkRule: ((href: string) => string | undefined) | undefined;

/**
 * An app's rule for where a link may go as it is drawn: the address to link to, or none, when the text is kept and no
 * link is drawn. The stored content isn't changed. Set once, when the app's modules load, on the server and the client.
 */
export function setLinkRule(rule: ((href: string) => string | undefined) | undefined): void {
  linkRule = rule;
}

/** A link's address under the app's rule. */
export const ruledHref = (href: string): string | undefined => (linkRule ? linkRule(href) : href);
