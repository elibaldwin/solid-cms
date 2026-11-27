import { FRAGMENT, findBlock, fragmentIdOf, type Block, type CmsConfig, type RegionDef } from "@cms/core";
import { Badge, ContextMenu, Icon, Tree, type MenuItem, type TreeNode } from "@cms/ui";
import { Component, Lock, Rows3 } from "@cms/ui/icons";
import { Show } from "solid-js";
import { componentIcon } from "../shell/icons";
import { startDrag } from "./drag";
import { componentLabel, slotLabel } from "../shell/labels";
import type { Session } from "./session";
import { loneSlot } from "./slots";

const slotKey = (block: string, slot: string) => `${block}/${slot}`;

/**
 * The page's blocks as a tree. A block's named slots are rows of their own: selecting one makes it the place new blocks
 * go. A block whose one slot is `children` holds its blocks directly, and an "Empty" row while it has none (OUTLINE-1, -3).
 */
export function Outline(props: { config: CmsConfig; blocks: readonly Block[]; session: Session; frame: () => HTMLIFrameElement | undefined; menu: () => MenuItem[] }) {
  const state = () => props.session.state;
  // Each block's component, kept as the tree is built, for the drag that starts on its row.
  const types = new Map<string, string>();
  // The lone slot of each block that has one, by block: a drop on the middle of its row goes inside (OUTLINE-2).
  const insides = new Map<string, string>();
  const nodes = (blocks: readonly Block[]): TreeNode[] =>
    blocks.map((block) => {
      types.set(block.id, block.type);
      const def = props.config.components.get(block.type);
      // A fragment instance is one row, named after its fragment. What is inside it is the fragment's, and is edited there.
      const fragment = block.type === FRAGMENT ? fragmentIdOf(block) : undefined;
      const label = fragment === undefined ? componentLabel(props.config, block.type) : (state().fragments[fragment]?.name ?? state().library.find((known) => known.id === fragment)?.name ?? "Fragment");
      return {
        id: block.id,
        label,
        ...(fragment === undefined ? {} : { detail: "Fragment" }),
        icon: fragment === undefined ? componentIcon(props.config, block.type) : Component,
        children: slotRows(block, label, fragment === undefined ? loneSlot(props.config, block.type) : undefined, Object.keys(def?.slots ?? {})),
      };
    });
  const slotRows = (block: Block, label: string, lone: string | undefined, slots: readonly string[]): TreeNode[] => {
    if (lone) {
      insides.set(block.id, slotKey(block.id, lone));
      const inner = block.slots?.[lone] ?? [];
      if (inner.length > 0) return nodes(inner);
      return [{ id: slotKey(block.id, lone), label: "Empty", name: `${label}, empty`, group: true }];
    }
    return slots.map((slot) => ({
          id: slotKey(block.id, slot),
          label: slotLabel(slot),
          // Said in full for assistive tech: which block's slot this is.
          name: `${label} ${slot}`,
          icon: Rows3,
          group: true,
          children: nodes(block.slots?.[slot] ?? []),
        }));
  };
  const selected = () => {
    const target = state().target;
    if (!target) return state().selected;
    // A lone slot that holds blocks has no row: its block's row stands for it.
    const parent = findBlock(props.blocks, target.parent);
    const lone = loneSlot(props.config, parent?.type) === target.slot && (parent?.slots?.[target.slot]?.length ?? 0) > 0;
    return lone ? target.parent : slotKey(target.parent, target.slot);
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
        also={state().also}
        onSelect={(node, how) => {
          // Shift extends the selection over siblings, for making a fragment of several blocks.
          if (!isSlot(node)) return how.extend ? props.session.extendTo(node.id) : props.session.select(node.id);
          const [parent = "", slot = ""] = node.id.split("/");
          props.session.setTarget(parent, slot);
        }}
        rowAttrs={(node) =>
          isSlot(node)
            ? { "data-outline-slot": node.id, "data-drop": dropMark(node.id) }
            : {
                "data-outline-block": node.id,
                "data-outline-inside": insides.get(node.id),
                "data-drop": dropMark(node.id),
                "data-fragment": types.get(node.id) === FRAGMENT ? "" : undefined,
                onPointerDown: (event: PointerEvent) => drag(node.id)(event),
                // A right-click acts on the row under the pointer, so it is selected first.
                // Unless it is one of several selected already: then the menu is about them all.
                onContextMenu: () => {
                  if (!state().also.includes(node.id) && state().selected !== node.id) props.session.select(node.id);
                },
              }
        }
      />
    </ContextMenu>
  );
}

/**
 * A layout region, as a row beside the page's blocks: not one of them. One click selects it (REGION-3), or, for a
 * region composed from blocks, opens it in place (PREVIEW-2). A region with unpublished changes says so.
 */
export function RegionRow(props: { region: RegionDef; onEdit: () => void; selected?: boolean; unpublished?: boolean }) {
  return (
    <button
      type="button"
      class="cms-outline-region"
      aria-label={`${props.region.label}, on every page${props.unpublished ? ", unpublished changes" : ""}`}
      aria-pressed={props.region.component ? (props.selected ? "true" : "false") : undefined}
      data-outline-region={props.region.name}
      onClick={() => props.onEdit()}
    >
      <Icon icon={Lock} size="sm" />
      <span class="cms-outline-region-label">{props.region.label}</span>
      <Show when={props.unpublished} fallback={<span class="cms-outline-region-detail">Every page</span>}>
        <Badge tone="warning">Unpublished</Badge>
      </Show>
    </button>
  );
}
