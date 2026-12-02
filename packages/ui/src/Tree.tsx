import type { JSX } from "@solidjs/web";
import { For, Show, createMemo, createSignal, createUniqueId } from "solid-js";
import { ChevronRight } from "lucide";
import { Icon, type IconNode } from "./Icon";
import { fullText } from "./Tooltip";

export interface TreeNode {
  id: string;
  label: string;
  /** The row's accessible name, when the label alone doesn't say enough. */
  name?: string;
  icon?: IconNode;
  /** A muted note after the label. */
  detail?: string;
  /** A structural row (a named slot, a folder): drawn quieter than an item. */
  group?: boolean;
  children?: readonly TreeNode[];
}

/**
 * A tree with one selection. Up and Down move through the visible rows, Right and Left open, close and step
 * between levels, Enter or Space selects. Everything starts open, unless `startClosed` says otherwise.
 */
export function Tree(props: {
  nodes: readonly TreeNode[];
  label: string;
  selected?: string | null | undefined;
  /** Rows selected along with `selected`. Shift-click and Shift+Enter report `extend`, for the owner to decide what joins. */
  also?: readonly string[] | undefined;
  onSelect: (node: TreeNode, how: { extend: boolean }) => void;
  /** Extra attributes for a row's element: data attributes for drop marks, pointer handlers for dragging. */
  rowAttrs?: (node: TreeNode) => JSX.HTMLAttributes<HTMLDivElement>;
  /** Controls at the end of a row, shown on hover and focus. */
  trailing?: (node: TreeNode) => JSX.Element;
  /** Rows start closed, but for those the selected row is in, which open as the selection moves. */
  startClosed?: boolean;
  class?: string;
}) {
  const id = createUniqueId();
  let root: HTMLUListElement | undefined;
  // The rows opened or closed by hand, each with the selection it was done under. A row opened by hand stays open; the
  // selected row and those it is in open, and stay open until closed by hand under that selection (SMALL-2).
  const [hand, setHand] = createSignal<ReadonlyMap<string, { open: boolean; selected: string | undefined }>>(new Map());
  const selectedPath = createMemo(() => pathTo(props.nodes, props.selected ?? undefined));
  const isClosed = (id: string) => {
    const done = hand().get(id);
    const onPath = selectedPath().has(id);
    if (done) return !done.open && !(onPath && done.selected !== (props.selected ?? undefined));
    return props.startClosed ? !onPath : false;
  };
  // The row that Tab lands on: the last one focused, else the selection, else the first.
  const [focused, setFocused] = createSignal<string | undefined>();
  const tabStop = () => focused() ?? props.selected ?? props.nodes[0]?.id;
  const toggle = (id: string, open?: boolean) => {
    if (open !== undefined && isClosed(id) === !open) return;
    setHand(new Map(hand()).set(id, { open: isClosed(id), selected: props.selected ?? undefined }));
  };
  const items = () => [...(root?.querySelectorAll<HTMLElement>('[role="treeitem"]') ?? [])];
  const focusItem = (item: HTMLElement | undefined) => item?.focus();

  const onKeyDown = (event: KeyboardEvent, node: TreeNode) => {
    if (event.target !== event.currentTarget) return;
    const item = event.currentTarget as HTMLElement;
    const all = items();
    const at = all.indexOf(item);
    const parent = !!node.children?.length;
    const open = parent && !isClosed(node.id);
    switch (event.key) {
      case "ArrowDown":
        focusItem(all[at + 1]);
        break;
      case "ArrowUp":
        focusItem(all[at - 1]);
        break;
      case "Home":
        focusItem(all[0]);
        break;
      case "End":
        focusItem(all.at(-1));
        break;
      case "ArrowRight":
        if (parent && !open) toggle(node.id, true);
        else if (open) focusItem(all[at + 1]);
        break;
      case "ArrowLeft":
        if (open) toggle(node.id, false);
        else focusItem((item.closest('[role="group"]')?.previousElementSibling as HTMLElement | null) ?? undefined);
        break;
      case "Enter":
      case " ":
        props.onSelect(node, { extend: event.shiftKey });
        break;
      default:
        return;
    }
    event.preventDefault();
    event.stopPropagation();
  };

  const level = (nodes: readonly TreeNode[], depth: number): JSX.Element => (
    <For each={nodes} keyed={(node) => node.id}>
      {(node) => (
        // The row is the tree item and owns the group after it, so its name is its own text, not its children's too.
        <li role="none" class="cms-tree-node">
          <div
            role="treeitem"
            class="cms-tree-row"
            aria-label={node().name}
            // Named by its label and detail only: controls at the end of the row are not part of what it is called.
            aria-labelledby={node().name ? undefined : `${id}-${node().id}-label${node().detail ? ` ${id}-${node().id}-detail` : ""}`}
            aria-level={depth}
            aria-selected={props.selected === node().id || props.also?.includes(node().id) ? "true" : "false"}
            aria-expanded={node().children?.length ? (isClosed(node().id) ? "false" : "true") : undefined}
            aria-owns={node().children?.length && !isClosed(node().id) ? `${id}-${node().id}` : undefined}
            tabindex={tabStop() === node().id ? 0 : -1}
            data-group={node().group ? "" : undefined}
            style={{ "--cms-tree-level": String(depth - 1) }}
            onKeyDown={(event) => onKeyDown(event, node())}
            onFocus={() => setFocused(node().id)}
            onClick={(event) => props.onSelect(node(), { extend: event.shiftKey })}
            {...(props.rowAttrs?.(node()) ?? {})}
          >
            <span
              class="cms-tree-toggle"
              aria-hidden="true"
              data-leaf={node().children?.length ? undefined : ""}
              onClick={(event) => {
                event.stopPropagation();
                toggle(node().id);
              }}
            >
              <Icon icon={ChevronRight} size="sm" />
            </span>
            <Show when={node().icon}>{(icon) => <Icon icon={icon()} class="cms-tree-icon" />}</Show>
            <span class="cms-tree-label" id={`${id}-${node().id}-label`} ref={fullText()}>
              {node().label}
            </span>
            <Show when={node().detail}>
              {/* The space keeps the row's text, read as one string, the same as its name. */}{" "}
              <span class="cms-tree-detail" id={`${id}-${node().id}-detail`}>
                {node().detail}
              </span>
            </Show>
            <Show when={props.trailing}>{(trailing) => <span class="cms-tree-trailing">{trailing()(node())}</span>}</Show>
          </div>
          <Show when={node().children?.length && !isClosed(node().id)}>
            <ul role="group" class="cms-tree-group" id={`${id}-${node().id}`}>
              {level(node().children ?? [], depth + 1)}
            </ul>
          </Show>
        </li>
      )}
    </For>
  );

  return (
    <ul ref={root} role="tree" aria-label={props.label} aria-multiselectable={props.also ? "true" : undefined} class={["cms-tree", props.class]}>
      {level(props.nodes, 1)}
    </ul>
  );
}

/** The ids of the rows a row is in, and its own. */
function pathTo(nodes: readonly TreeNode[], id: string | undefined): Set<string> {
  const found = new Set<string>();
  const walk = (level: readonly TreeNode[]): boolean =>
    level.some((node) => {
      if (node.id === id || walk(node.children ?? [])) {
        found.add(node.id);
        return true;
      }
      return false;
    });
  if (id !== undefined) walk(nodes);
  return found;
}
