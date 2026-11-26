import { withIconSprite } from "./icons/sprite";

// An element marked data-once="key" that a page draws more than once: the place picker's script and its question's
// places, which the title's picker and the location card both carry.
const ONCE = /<(script|template)\b[^>]*\bdata-once="([^"]+)"[^>]*>[\s\S]*?<\/\1>/g;

/** A page with only the first of each element marked `data-once` with the same key. */
export function withoutRepeats(html: string): string {
  const seen = new Set<string>();
  return html.replace(ONCE, (whole, _tag: string, key: string) => {
    if (seen.has(key)) return "";
    seen.add(key);
    return whole;
  });
}

/** The page as it is sent: each element marked once drawn once, and each icon drawn more than once defined once. */
export const finishPage = (html: string) => withIconSprite(withoutRepeats(html));
