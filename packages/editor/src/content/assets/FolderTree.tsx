import { Tree, type TreeNode } from "@cms/ui";
import { Folder, FolderX, Images } from "@cms/ui/icons";
import { createSignal } from "solid-js";
import type { AssetFolders } from "../../api";
import { UNFILED, folderName, trailOf } from "./place";

/** What a drag of assets carries: their ids, as JSON. */
export const ASSETS_DRAG = "application/x-cms-assets";

const parentOf = (path: string) => (path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "");
const counted = (count: number) => (count === 1 ? "1 asset" : `${count} assets`);

/**
 * The folders as tree rows, each with how many assets it holds, its own and its folders' together (ASSET-1). "All assets"
 * and "Not in a folder" come first; held to one folder, the tree is that folder and those in it.
 */
export function folderNodes(tree: AssetFolders, options: { root?: string | undefined; skip?: string | undefined } = {}): TreeNode[] {
  const totals = new Map<string, number>();
  for (const folder of tree.folders) for (const above of trailOf(folder.path)) totals.set(above, (totals.get(above) ?? 0) + folder.assets);
  const children = new Map<string, string[]>();
  for (const { path } of tree.folders) {
    if (options.skip && (path === options.skip || path.startsWith(`${options.skip}/`))) continue;
    const parent = parentOf(path);
    children.set(parent, [...(children.get(parent) ?? []), path]);
  }
  const node = (path: string): TreeNode => {
    const total = totals.get(path) ?? 0;
    return { id: path, label: folderName(path), detail: String(total), name: `${folderName(path)}, ${counted(total)}`, icon: Folder, children: (children.get(path) ?? []).map(node) };
  };
  if (options.root) return [node(options.root)];
  return [
    { id: "", label: "All assets", detail: String(tree.total), name: `All assets, ${counted(tree.total)}`, icon: Images },
    { id: UNFILED, label: "Not in a folder", detail: String(tree.unfiled), name: `Not in a folder, ${counted(tree.unfiled)}`, icon: FolderX },
    ...(children.get("") ?? []).map(node),
  ];
}

/** The folders beside the grid. Assets dragged onto a folder, or onto "Not in a folder", are moved there (ASSET-5). */
export function FolderTree(props: {
  tree: AssetFolders;
  selected: string;
  root?: string | undefined;
  label?: string;
  onSelect: (path: string) => void;
  onDrop?: (ids: string[], folder: string) => void;
}) {
  const [over, setOver] = createSignal<string | undefined>();
  const takes = (event: DragEvent) => !!props.onDrop && !!event.dataTransfer?.types.includes(ASSETS_DRAG);
  return (
    <Tree
      class="cms-folder-tree"
      label={props.label ?? "Folders"}
      nodes={folderNodes(props.tree, { root: props.root })}
      selected={props.selected}
      startClosed
      onSelect={(node) => props.onSelect(node.id)}
      rowAttrs={(node) =>
        node.id === ""
          ? {}
          : {
              "data-drop": over() === node.id ? "" : undefined,
              onDragOver: (event: DragEvent) => {
                if (!takes(event)) return;
                event.preventDefault();
                if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
                setOver(node.id);
              },
              onDragLeave: () => setOver((now) => (now === node.id ? undefined : now)),
              onDrop: (event: DragEvent) => {
                if (!takes(event)) return;
                event.preventDefault();
                event.stopPropagation();
                setOver(undefined);
                const ids = JSON.parse(event.dataTransfer!.getData(ASSETS_DRAG) || "[]") as string[];
                if (ids.length > 0) props.onDrop!(ids, node.id === UNFILED ? "" : node.id);
              },
            }
      }
    />
  );
}
