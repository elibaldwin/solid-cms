// NEST-1: what HTML forbids and a browser's parser takes apart: a link or a control opened inside a link or a button.
// Read from the HTML as sent, since the parser has already split it by the time a page's DOM can be asked.

/** Elements whose content is text to the parser, so a tag in it isn't one. */
const RAW = new Set(["script", "style", "textarea", "title", "xmp", "noscript", "template"]);
/** What a link or a button can't hold. An input is one unless it's hidden. */
const CONTROLS = new Set(["a", "button", "select", "textarea", "input", "details", "embed", "label"]);
const TAG = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w-]*)((?:\s+[^\s"'>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*)\s*\/?>/g;

export interface NestedControl {
  /** The link or button that holds it: its tag and the first of its classes, "a.uf-basic-card". */
  outer: string;
  /** What it holds: "a", "button", "input". */
  inner: string;
}

const attribute = (attributes: string, name: string) => new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, "i").exec(attributes)?.slice(1).find((value) => value !== undefined);
const named = (tag: string, attributes: string) => {
  const classes = (attribute(attributes, "class") ?? "").split(/\s+/).filter(Boolean);
  return classes.length ? `${tag}.${classes[0]}` : tag;
};

/** Every control opened inside a link or a button in the HTML as sent, in document order. */
export function nestedControls(html: string): NestedControl[] {
  const found: NestedControl[] = [];
  const open: { tag: string; name: string }[] = [];
  TAG.lastIndex = 0;
  for (let match = TAG.exec(html); match; match = TAG.exec(html)) {
    if (match[0].startsWith("<!--")) continue;
    const closing = match[1] === "/";
    const tag = match[2]!.toLowerCase();
    const attributes = match[3] ?? "";
    if (!closing && RAW.has(tag)) {
      const end = html.toLowerCase().indexOf(`</${tag}`, TAG.lastIndex);
      TAG.lastIndex = end < 0 ? html.length : end;
      continue;
    }
    if (closing) {
      const at = open.findLastIndex((each) => each.tag === tag);
      if (at >= 0) open.splice(at);
      continue;
    }
    const control = CONTROLS.has(tag) && !(tag === "input" && (attribute(attributes, "type") ?? "").toLowerCase() === "hidden");
    if (control && open.length) found.push({ outer: open.at(-1)!.name, inner: tag });
    if (tag === "a" || tag === "button") open.push({ tag, name: named(tag, attributes) });
  }
  return found;
}

/** The same, said once for each kind, with how often: "a.uf-basic-card holds a (2)". */
export const describeNested = (found: readonly NestedControl[]) => {
  const counts = new Map<string, number>();
  for (const each of found) counts.set(`${each.outer} holds ${each.inner}`, (counts.get(`${each.outer} holds ${each.inner}`) ?? 0) + 1);
  return [...counts].map(([said, count]) => (count > 1 ? `${said} (${count})` : said));
};
