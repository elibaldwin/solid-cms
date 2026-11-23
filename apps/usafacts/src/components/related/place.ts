/** The place a reader with no known location sees (QUIET-3): the country. */
export const PLACE = "US";

/** The title's words around the place, in the content's message format: "{location}" and "{location, select, US {the } other {}}". */
export function placeText(template: string | undefined, place: string): string {
  return (template ?? "")
    .replace(/\{\s*location\s*,\s*select\s*,((?:[^{}]*\{[^{}]*\})*)\s*\}/g, (_, cases: string) => {
      const branches = new Map([...cases.matchAll(/([\w-]+)\s*\{([^{}]*)\}/g)].map(([, key, text]) => [key!, text!]));
      return branches.get(place) ?? branches.get("other") ?? "";
    })
    .replace(/\{\s*location\s*\}/g, place)
    .replace(/\s+/g, " ");
}
