/** Links each block to the DOM nodes its component returned, without adding anything to the DOM. */
export interface BlockRegistry {
  set(id: string, nodes: readonly Node[]): void;
  delete(id: string, nodes: readonly Node[]): void;
  /** The nodes of something that is made of other blocks: a fragment instance. They stay findable as the blocks they are. */
  setGroup(id: string, nodes: readonly Node[]): void;
  /** The root nodes of a block, in document order. */
  nodesOf(id: string): readonly Node[];
  /** The innermost block whose root nodes contain `node`. */
  blockAt(node: Node | null): string | undefined;
  /** The union of the block's root node boxes and of what they hold directly where it reaches past them, in viewport coordinates. */
  rectOf(id: string): DOMRect | undefined;
}

function boxOf(node: Node): DOMRect | undefined {
  if (node instanceof Element) return node.getBoundingClientRect();
  if (node.nodeType !== Node.TEXT_NODE || !node.textContent?.trim()) return undefined;
  const range = node.ownerDocument!.createRange();
  range.selectNodeContents(node);
  return range.getBoundingClientRect();
}

/**
 * RING-2: a root's box, and the boxes of the elements directly inside it, so a block whose items reach past its edges (a
 * list whose rows stand out from it) is outlined around them, with the page's layout as it is. Not where the root clips
 * what it holds, and not what is placed out of the flow.
 */
function boxesOf(node: Node): DOMRect[] {
  const own = boxOf(node);
  if (!(node instanceof Element)) return own ? [own] : [];
  const view = node.ownerDocument.defaultView;
  const style = view?.getComputedStyle(node);
  if (!view || !style || style.overflowX !== "visible" || style.overflowY !== "visible") return own ? [own] : [];
  const held = [...node.children].filter((child) => !["absolute", "fixed"].includes(view.getComputedStyle(child).position)).map((child) => child.getBoundingClientRect());
  return own ? [own, ...held] : held;
}

export function createBlockRegistry(): BlockRegistry {
  const byId = new Map<string, readonly Node[]>();
  const byNode = new WeakMap<Node, string>();
  return {
    set(id, nodes) {
      byId.set(id, nodes);
      for (const node of nodes) byNode.set(node, id);
    },
    setGroup(id, nodes) {
      byId.set(id, nodes);
    },
    delete(id, nodes) {
      if (byId.get(id) === nodes) byId.delete(id);
      for (const node of nodes) if (byNode.get(node) === id) byNode.delete(node);
    },
    nodesOf: (id) => byId.get(id) ?? [],
    blockAt(node) {
      for (let current = node; current; current = current.parentNode) {
        const id = byNode.get(current);
        if (id !== undefined) return id;
      }
      return undefined;
    },
    rectOf(id) {
      const boxes = (byId.get(id) ?? []).flatMap(boxesOf).filter((box) => box.width > 0 || box.height > 0);
      if (boxes.length === 0) return undefined;
      const left = Math.min(...boxes.map((box) => box.left));
      const top = Math.min(...boxes.map((box) => box.top));
      const right = Math.max(...boxes.map((box) => box.right));
      const bottom = Math.max(...boxes.map((box) => box.bottom));
      return new DOMRect(left, top, right - left, bottom - top);
    },
  };
}
