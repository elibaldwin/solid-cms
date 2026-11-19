/** Custom properties for an element's style: only the ones that are set, and no style attribute at all when none is. */
export function vars(values: Record<string, string | undefined>): Record<string, string> | undefined {
  const set = Object.entries(values).filter((entry): entry is [string, string] => entry[1] !== undefined && entry[1] !== "");
  return set.length > 0 ? Object.fromEntries(set) : undefined;
}
