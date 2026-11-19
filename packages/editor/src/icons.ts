import type { CmsConfig } from "@cms/core";
import type { IconNode } from "@cms/ui";
import { LayoutPanelTop, MousePointerClick, Square } from "@cms/ui/icons";

/** A component's icon: the one it declares, or one that says what kind it is (a container, an interactive block, a leaf). */
export function componentIcon(config: CmsConfig, name: string): IconNode {
  const def = config.components.get(name);
  if (def?.icon) return def.icon as IconNode;
  if (Object.keys(def?.slots ?? {}).length > 0) return LayoutPanelTop;
  return def?.mode === "interactive" ? MousePointerClick : Square;
}
