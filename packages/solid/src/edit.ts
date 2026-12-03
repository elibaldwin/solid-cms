import { createContext, createSignal, useContext } from "solid-js";

let editing = false;

/** Turned on by the editor preview. Nothing else calls this, so everywhere else `editable` returns undefined. */
export function setEditing(on: boolean): void {
  editing = on;
}

/** Whether this is the editor's preview: a stand-in a reader shouldn't see can show itself there (COVER-3). */
export function isEditing(): boolean {
  return editing;
}

/** A value the server wrote into the editor's preview for script to read (the host's `previewValues`), in the preview only. */
export function previewValue(name: string): string | undefined {
  if (typeof document === "undefined") return undefined;
  return document.head.querySelector<HTMLMetaElement>(`meta[name="cms:${CSS.escape(name)}"]`)?.content || undefined;
}

/**
 * Marks the element that renders a text or rich text prop, so the editor can edit it in place:
 *
 *   <h1 data-cms-edit={editable("title")}>{props.title}</h1>
 *
 * In production it returns undefined, and the attribute is not rendered at all.
 */
export function editable(prop: string): string | undefined {
  return editing ? prop : undefined;
}

/** The preview's: the key of the block whose component is being drawn (SHEET-2). */
export const BlockKey = createContext<string | null>(null);
const parents = new Map<string, string | undefined>();
const [selectedKey, setSelectedKey] = createSignal<string | null>(null);
let nodesOfSelected: (key: string) => readonly Node[] = () => [];

/** The preview's: notes the block a block is drawn inside, until the returned function is called. */
export function placeBlock(key: string, parent: string | undefined): () => void {
  parents.set(key, parent);
  return () => {
    if (parents.get(key) === parent) parents.delete(key);
  };
}

/** The preview's: the selected block, and where its nodes are found. */
export function setSelectedBlock(key: string | null, nodesOf: (key: string) => readonly Node[]): void {
  nodesOfSelected = nodesOf;
  setSelectedKey(key);
}

/**
 * Whether the block this component draws, or a block inside it, is selected in the editor's preview (SHEET-2). A part
 * the page keeps hidden (a sheet, a closed section) can open while it is. Given an element, it is whether the selected
 * block is drawn inside that element, for a part that hides some of its blocks (a tab's panel). Always false on a
 * published page. Call it in the component's body:
 *
 *   const selected = useSelected();
 *   <details open={selected() || undefined}>…</details>
 */
export function useSelected(within?: () => Element | undefined): () => boolean {
  const own = useContext(BlockKey);
  if (own === null) return () => false;
  return () => {
    const key = selectedKey();
    if (key === null) return false;
    if (within) {
      const element = within();
      return !!element && nodesOfSelected(key).some((node) => element.contains(node));
    }
    for (let at: string | undefined = key; at !== undefined; at = parents.get(at)) if (at === own) return true;
    return false;
  };
}
