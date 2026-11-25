import { tokens } from "../../src/schema/tokens";

// FID-5: which token's value a live value equals, so a fix reads "use this token". Colors are resolved in the browser
// (canvas), as the collector resolves them; sizes from rem at 16px.

type Node = { $value?: unknown; $breakpoints?: Record<string, unknown> } | { [key: string]: Node };

/** Every token, by its dotted name, with references followed. */
export function flatTokens(): { name: string; value: string; md?: string }[] {
  const out: { name: string; value: string; md?: string }[] = [];
  const lookup = (path: string): unknown => path.split(".").reduce<unknown>((node, key) => (node as Record<string, unknown> | undefined)?.[key], tokens);
  const resolve = (value: string, depth = 0): string =>
    depth > 8 ? value : value.replace(/\{([^}]+)\}/g, (_, path: string) => resolve(String((lookup(path) as { $value?: unknown } | undefined)?.$value ?? `{${path}}`), depth + 1));
  const walk = (node: Node, path: string[]) => {
    if (node && typeof node === "object" && "$value" in node) {
      const md = (node.$breakpoints as Record<string, unknown> | undefined)?.md;
      out.push({ name: path.join("."), value: resolve(String(node.$value)), md: md === undefined ? undefined : resolve(String(md)) });
      return;
    }
    for (const [key, child] of Object.entries(node ?? {})) if (!key.startsWith("$")) walk(child as Node, [...path, key]);
  };
  walk(tokens as unknown as Node, []);
  return out;
}

const pxOf = (value: string, size?: number): number | undefined => {
  const trimmed = value.trim();
  if (/^-?[\d.]+rem$/.test(trimmed)) return parseFloat(trimmed) * 16;
  if (/^-?[\d.]+px$/.test(trimmed)) return parseFloat(trimmed);
  if (/^-?[\d.]+%$/.test(trimmed) && size) return (parseFloat(trimmed) / 100) * size;
  if (/^-?[\d.]+em$/.test(trimmed) && size) return parseFloat(trimmed) * size;
  if (/^-?[\d.]+$/.test(trimmed) && size) return parseFloat(trimmed) * size;
  if (trimmed === "0") return 0;
  return undefined;
};

export interface TokenIndex {
  colors: { name: string; rgba: string }[];
  list: { name: string; value: string; md?: string }[];
}

/** The tokens a live value equals, at a width. */
export function tokensFor(index: TokenIndex, kind: string, live: string, width: number, size?: number, sameColor?: (a: string, b: string) => boolean): string[] {
  const at = (token: { value: string; md?: string }) => (width >= 768 && token.md !== undefined ? token.md : token.value);
  if (kind === "color" || kind === "background") return index.colors.filter((token) => sameColor?.(token.rgba, live)).map((token) => token.name);
  if (kind === "weight") return index.list.filter((token) => token.name.endsWith(".font-weight") && at(token) === live).map((token) => token.name.replace(/\.font-weight$/, ""));
  const value = parseFloat(live);
  if (Number.isNaN(value)) return [];
  const suffix = kind === "size" ? ".font-size" : kind === "line-height" ? ".line-height" : kind === "letter-spacing" ? ".letter-spacing" : null;
  if (suffix) {
    return index.list
      .filter((token) => token.name.endsWith(suffix) && Math.abs((pxOf(at(token), kind === "size" ? undefined : size) ?? NaN) - value) <= (kind === "size" ? 0.25 : 0.5))
      .map((token) => token.name.replace(suffix, ""));
  }
  if (kind === "radius") return index.list.filter((token) => token.name.startsWith("radius.") && pxOf(at(token)) === value).map((token) => token.name);
  return [];
}
