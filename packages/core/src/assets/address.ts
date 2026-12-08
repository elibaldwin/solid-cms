import { RESIZABLE } from "./variants";

/**
 * Where a site's media are read from when a store serves them, not the site's server (BLOB-2): `base` is the store's
 * public address, `route` the path the server answers them under, and `widths` the sizes every image has stored beside
 * it (BLOB-3), which a page asks the store for. Unset, a page asks the server for everything, as it always has.
 */
export interface MediaAddress {
  base: string;
  route: string;
  widths: readonly number[];
}

/** The cms_meta key that holds the widths every image has stored, once `cms media sizes` has made them all. */
export const SIZES_META = "media_sizes";

let address: MediaAddress | undefined;
export const setMediaAddress = (next: MediaAddress | undefined) => void (address = next);
export const mediaAddress = (): MediaAddress | undefined => address;

type Addressable = { url?: unknown; storageKey?: unknown; mime?: unknown; route?: string };

/**
 * Gives every uploaded file in a value its public address: `url` becomes the store's, `route` keeps the server's (for
 * a size or crop that isn't stored), and an image gets the stored sizes. The value isn't changed: what holds a file is
 * copied, and the rest is shared. Nothing is copied when no address is set.
 */
export function addressMedia<T>(value: T, at: MediaAddress | undefined = address): T {
  if (!at) return value;
  const done = new Map<object, unknown>();
  const visit = (node: unknown): unknown => {
    if (typeof node !== "object" || node === null) return node;
    if (done.has(node)) return done.get(node);
    done.set(node, node);
    let out: unknown = node;
    if (Array.isArray(node)) {
      const items = node.map(visit);
      if (items.some((item, index) => item !== node[index])) out = items;
    } else if (Object.getPrototypeOf(node) === Object.prototype || Object.getPrototypeOf(node) === null) {
      const entries = Object.entries(node).map(([key, child]) => [key, visit(child)] as const);
      const changed = entries.some(([key, child]) => child !== (node as Record<string, unknown>)[key]);
      const file = node as Addressable;
      const own = typeof file.storageKey === "string" && typeof file.url === "string" && file.route === undefined && file.url.startsWith(`${at.route}/`);
      if (changed || own) {
        const copy: Record<string, unknown> = Object.fromEntries(entries);
        if (own) {
          copy.route = file.url;
          copy.url = `${at.base}/${file.storageKey as string}`;
          if (at.widths.length > 0 && RESIZABLE.includes(String(file.mime ?? ""))) copy.sizes = { base: `${at.base}/_v/${file.storageKey as string}`, widths: at.widths };
        }
        out = copy;
      }
    }
    done.set(node, out);
    return out;
  };
  return visit(value) as T;
}
