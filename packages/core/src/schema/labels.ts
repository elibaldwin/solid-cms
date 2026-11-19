/** Turns a code name into words: "seoTitle" and "ProductCard" become "Seo title" and "Product card". */
export function humanize(name: string): string {
  const words = name
    .replace(/[_-]+/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .trim()
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** What the editor calls something: its declared label, or its name in words. Internal names are never shown as they are. */
export const labelOf = (named: { name?: string; label?: string | undefined; options?: { label?: string | undefined } } | undefined, name: string): string =>
  named?.label ?? named?.options?.label ?? humanize(name);
