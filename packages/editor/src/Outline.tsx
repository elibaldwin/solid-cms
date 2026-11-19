import type { Block, CmsConfig } from "@cms/core";
import { ContextMenu, Tree, type MenuItem, type TreeNode } from "@cms/ui";
import { Rows3 } from "@cms/ui/icons";
import { componentIcon } from "./icons";
import { startDrag } from "./drag";
import { componentLabel, slotLabel } from "./labels";
import type { Session } from "./session";

const slotKey = (block: string, slot: string) => `${block}/${slot}`;

/** The page's blocks as a tree. A block's slots are rows of their own: selecting one makes it the place new blocks go. */
export function Outline(props: { config: CmsConfig; blocks: readonly Block[]; session: Session; frame: () => HTMLIFrameElement | undefined; menu: () => MenuItem[] }) {
  const state = () => props.session.state;
  // Each block's component, kept as the tree is built, for the drag that starts on its row.
  const types = new Map<string, string>();
  const nodes = (blocks: readonly Block[]): TreeNode[] =>
    blocks.map((block) => {
      types.set(block.id, block.type);
      const def = props.config.components.get(block.type);
      const label = componentLabel(props.config, block.type);
      return {
        id: block.id,
        label,
        icon: componentIcon(props.config, block.type),
        children: Object.keys(def?.slots ?? {}).map((slot) => ({
          id: slotKey(block.id, slot),
          label: slotLabel(slot),
          // Said in full for assistive tech: which block's slot this is.
          name: `${label} ${slot}`,
          icon: Rows3,
          group: true,
          children: nodes(block.slots?.[slot] ?? []),
        })),
      };
    });
  const selected = () => {
    const target = state().target;
    return target ? slotKey(target.parent, target.slot) : state().selected;
  };
  const dropMark = (key: string) => {
    const drop = state().outlineDrop;
    return drop?.key === key ? (drop.ok ? drop.where : "refused") : undefined;
  };
  const isSlot = (node: TreeNode) => node.group === true;
  const drag = (id: string) => startDrag(props.session, props.frame, () => ({ type: types.get(id) ?? "", id }));

  return (
    <ContextMenu label="Block actions" items={() => (state().selected ? props.menu() : [])}>
      <Tree
        label="Blocks"
        nodes={nodes(props.blocks)}
        selected={selected()}
        onSelect={(node) => {
          if (!isSlot(node)) return props.session.select(node.id);
          const [parent = "", slot = ""] = node.id.split("/");
          props.session.setTarget(parent, slot);
        }}
        rowAttrs={(node) =>
          isSlot(node)
            ? { "data-outline-slot": node.id, "data-drop": dropMark(node.id) }
            : {
                "data-outline-block": node.id,
                "data-drop": dropMark(node.id),
                onPointerDown: (event: PointerEvent) => drag(node.id)(event),
                // A right-click acts on the row under the pointer, so it is selected first.
                onContextMenu: () => props.session.select(node.id),
              }
        }
      />
    </ContextMenu>
  );
}
