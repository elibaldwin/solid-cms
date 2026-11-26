// An icon drawn more than once in a page is defined once, at the top of the body, and each drawing uses it (ICON-2): a
// county answer's picker draws the same arrow about 3,200 times. Plain functions, run on the page's finished HTML.

// An icon as the Icon component draws it: its own <svg>, named by data-icon. The set's files hold no <svg> of their own.
const ICON = /<svg\b([^>]*\bdata-icon="([a-z0-9-]+)"[^>]*)>([\s\S]*?)<\/svg>/g;

/**
 * The page with every icon drawn more than once given as one symbol in a sprite at the start of the body, and each of
 * its drawings as a <use> of it. Each keeps its own <svg>, with its name, class, size and color. The sprite is drawn
 * (at no size) rather than hidden, so a clip or gradient inside a symbol still works.
 */
export function withIconSprite(html: string): string {
  const body = /<body\b[^>]*>/.exec(html);
  if (!body) return html;
  const counts = new Map<string, number>();
  for (const match of html.matchAll(ICON)) {
    if (match[3]!.trim() === "" || /\bdata-icon-missing=/.test(match[1]!) || !/\bviewBox="[^"]+"/.test(match[1]!)) continue;
    const key = `${match[2]}\n${match[1]!.match(/\bviewBox="([^"]+)"/)![1]}\n${match[3]}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const ids = new Map<string, string>();
  const symbols: string[] = [];
  const taken = new Set<string>();
  for (const [key, count] of counts) {
    if (count < 2) continue;
    const [name, viewBox] = key.split("\n", 2) as [string, string];
    let id = `uf-icon-${name}`;
    for (let n = 2; taken.has(id); n++) id = `uf-icon-${name}-${n}`;
    taken.add(id);
    ids.set(key, id);
    symbols.push(`<symbol id="${id}" viewBox="${viewBox}">${key.slice(name.length + viewBox.length + 2)}</symbol>`);
  }
  if (symbols.length === 0) return html;
  const sprite = `<svg class="uf-icon-sprite" width="0" height="0" aria-hidden="true" focusable="false" style="position:absolute;overflow:hidden">${symbols.join("")}</svg>`;
  const used = html.replace(ICON, (whole, attrs: string, name: string, inner: string) => {
    const viewBox = /\bviewBox="([^"]+)"/.exec(attrs)?.[1];
    const id = viewBox === undefined ? undefined : ids.get(`${name}\n${viewBox}\n${inner}`);
    if (!id) return whole;
    // A use fills its icon's box; one whose box doesn't start at 0 0 is placed on it.
    const [x, y, width, height] = viewBox!.trim().split(/[\s,]+/);
    const box = Number(x) === 0 && Number(y) === 0 ? "" : ` x="${x}" y="${y}" width="${width}" height="${height}"`;
    return `<svg${attrs}><use href="#${id}"${box}></use></svg>`;
  });
  const at = /<body\b[^>]*>/.exec(used)!;
  return used.slice(0, at.index + at[0].length) + sprite + used.slice(at.index + at[0].length);
}
