import { readdirSync } from "node:fs";
import { join } from "node:path";
import { walkBlocks, type Block } from "@cms/core";
import { buttonIconName, iconNameOf } from "../../src/icons/set";

// ICON-4: the icon names the content stores that the set can't draw, for the page sweep.

/** The names in the app's icon set (src/icons/svg). */
export const iconSet = (dir = join(import.meta.dir, "../../src/icons/svg")): ReadonlySet<string> =>
  new Set(
    readdirSync(dir)
      .filter((name) => name.endsWith(".svg"))
      .map(iconNameOf),
  );

/**
 * The stored icon names in a block tree that draw nothing, read as the components read them: a button's (with an icon
 * position) at its size, an icon title's library icon by its full name.
 */
export function missingIconNames(blocks: readonly Block[], has: (name: string) => boolean): string[] {
  const missing = new Set<string>();
  const visit = (value: unknown): void => {
    if (Array.isArray(value)) for (const item of value) visit(item);
    else if (value && typeof value === "object") {
      const each = value as Record<string, unknown>;
      const name = typeof each.iconName === "string" ? each.iconName.trim() : "";
      if (name) {
        if ("iconPosition" in each) {
          if (each.iconPosition && each.iconPosition !== "None" && !buttonIconName(name, each.size as string | undefined, has)) missing.add(name);
        } else if ("icon" in each) {
          if (each.icon === "library" && !has(name)) missing.add(name);
        } else if (!has(name) && !buttonIconName(name, undefined, has)) missing.add(name);
      }
      for (const item of Object.values(each)) visit(item);
    }
  };
  for (const block of walkBlocks(blocks)) visit(block.props);
  return [...missing].sort();
}
