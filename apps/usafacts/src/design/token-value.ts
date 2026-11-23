import { tokens } from "../schema/tokens";

/** A token's value by its path ("banner.purple.icon"), with the tokens it refers to filled in. */
export function tokenValue(path: string): string | undefined {
  let node: unknown = tokens;
  for (const part of path.split(".")) node = (node as Record<string, unknown> | undefined)?.[part];
  const value = (node as { $value?: unknown } | undefined)?.$value;
  return typeof value === "string" ? value.replace(/\{([\w.-]+)\}/g, (whole, ref: string) => tokenValue(ref) ?? whole) : undefined;
}
