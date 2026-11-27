import type { CmsConfig } from "@cms/core";

/**
 * A component's one place for blocks, when it has only one and it is called `children`. The outline shows such a
 * component's blocks directly under it, with no row naming the place (OUTLINE-1): the name would say nothing.
 */
export function loneSlot(config: CmsConfig, type: string | undefined): string | undefined {
  const names = Object.keys((type && config.components.get(type)?.slots) || {});
  return names.length === 1 && names[0] === "children" ? names[0] : undefined;
}
