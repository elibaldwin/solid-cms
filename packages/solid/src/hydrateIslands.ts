import { hydrate } from "@solidjs/web";
import { NoHydration, createComponent, type Component } from "solid-js";
import { EmbedContext } from "./embeds";
import { ISLAND_DATA_ID, decodeProps, islandRenderId, type IslandData, type IslandMap } from "./islands";

function hydrateIsland(islands: IslandMap, island: IslandData): void {
  const impl = islands[island.type] as Component<Record<string, unknown>> | undefined;
  if (!impl) {
    console.error(`Interactive component "${island.type}" is not in the map given to hydrateIslands, so it stays static.`);
    return;
  }
  const renderId = islandRenderId(island.id);
  const keyed = `[_hk^="${CSS.escape(renderId)}"]`;
  // A component can draw a block's content twice (a chart, and the same chart in its description's dialog): each copy is
  // hydrated in its own container, as gathering a render's keys looks only inside the element hydrated.
  const containers = new Set<HTMLElement>();
  for (const node of document.querySelectorAll(keyed)) {
    if (node.parentElement && !node.parentElement.closest(keyed)) containers.add(node.parentElement);
  }
  for (const container of containers) hydrateCopy(impl, island, renderId, container);
}

function hydrateCopy(impl: Component<Record<string, unknown>>, island: IslandData, renderId: string, container: HTMLElement): void {
  const slots: Record<string, unknown> = {};
  for (const [name, count] of Object.entries(island.slots)) {
    // Static children stay as server HTML: NoHydration yields nothing while hydrating, so their nodes are left alone.
    slots[name] = Array.from({ length: count }, () => createComponent(NoHydration, { children: undefined }));
  }
  // The same tree the server rendered: the island's component under an embed context that says "none here".
  const provider = EmbedContext as unknown as Component<{ value: null; children: unknown }>;
  hydrate(
    () =>
      createComponent(provider, {
        value: null,
        get children() {
          return createComponent(impl, Object.defineProperties(decodeProps(island.props), Object.getOwnPropertyDescriptors(slots)));
        },
      }),
    container,
    { renderId },
  );
}

/**
 * Hydrates every interactive block of a published page, each as its own root.
 * It takes the interactive components by name and nothing else, so the client entry that calls it
 * carries no content types, tokens or plugins. Call it outside any reactive scope.
 */
export function hydrateIslands(islands: IslandMap): void {
  const run = () => {
    // One list for the page's blocks, and one more for each other tree the host rendered beside them.
    for (const source of document.querySelectorAll(`script[id^="${ISLAND_DATA_ID}"]`)) {
      for (const island of JSON.parse(source.textContent || "[]") as IslandData[]) hydrateIsland(islands, island);
    }
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run, { once: true });
  else run();
}
