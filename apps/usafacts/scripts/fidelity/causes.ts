// FID-18, M48: why a difference inside a block is left as it is. Each entry names what it covers (a component, and
// where it is: pages, the place the gap is read at, the kind) and the cause, so the report can show each difference
// beside its cause and list the ones that have none. A difference that is ours is fixed rather than written here.

export interface Cause {
  component: string;
  /** The sample pages it covers; all, when absent. */
  paths?: readonly string[];
  /** The place the difference is read at ("above \"…\"", "bottom", the look's words); any, when absent. */
  at?: RegExp;
  kind?: "gap" | "ground" | "border" | "radius";
  cause: string;
}

export const CAUSES: readonly Cause[] = [];

/** The cause written for a difference, if any. */
export function causeOf(entry: { component: string; kind: string; at: string; path: string }): string | undefined {
  return CAUSES.find((cause) => cause.component === entry.component && (!cause.kind || cause.kind === entry.kind) && (!cause.paths || cause.paths.includes(entry.path)) && (!cause.at || cause.at.test(entry.at)))?.cause;
}
