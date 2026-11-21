import { FRAGMENT_TYPE, type CmsConfig } from "@cms/core";
import type { IconNode } from "@cms/ui";
import { Component, LayoutPanelTop, MousePointerClick, Square } from "@cms/ui/icons";

/** A component's icon: the one it declares, or one that says what kind it is (a container, an interactive block, a leaf). */
export function componentIcon(config: CmsConfig, name: string): IconNode {
  const def = config.components.get(name);
  if (def?.icon) return def.icon as IconNode;
  if (Object.keys(def?.slots ?? {}).length > 0) return LayoutPanelTop;
  return def?.mode === "interactive" ? MousePointerClick : Square;
}

/** A content type's icon: the one it declares, the fragment's own for fragments, or none (ED-2). */
export function typeIcon(config: CmsConfig, name: string): IconNode | undefined {
  const declared = config.types.get(name)?.icon;
  if (declared) return declared as IconNode;
  return name === FRAGMENT_TYPE ? Component : undefined;
}
