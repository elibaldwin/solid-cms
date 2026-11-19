import type { CmsConfig } from "@cms/core";
import { hydrate } from "@solidjs/web";
import { NoHydration, createComponent } from "solid-js";
import type { AnyComponent, SlotContent } from "./component";
import { ISLAND_DATA_ID, islandRenderId, type IslandData } from "./islands";

function hydrateIsland(config: CmsConfig<AnyComponent>, island: IslandData): void {
  const def = config.components.get(island.type);
  const renderId = islandRenderId(island.id);
  const container = document.querySelector(`[_hk^="${CSS.escape(renderId)}"]`)?.parentElement;
  if (!def || !container) return;
  const slots: Record<string, SlotContent> = {};
  for (const [name, count] of Object.entries(island.slots)) {
    // Static children stay as server HTML: NoHydration yields nothing while hydrating, so their nodes are left alone.
    slots[name] = Array.from({ length: count }, () => createComponent(NoHydration, { children: undefined }));
  }
  hydrate(() => createComponent(def.impl, { ...island.props, ...slots }), container, { renderId });
}

/**
 * Hydrates every interactive block of a published page, each as its own root.
 * Call it from the client entry, outside any reactive scope.
 */
export function hydrateIslands(config: CmsConfig<AnyComponent>): void {
  const run = () => {
    const source = document.getElementById(ISLAND_DATA_ID);
    if (!source?.textContent) return;
    for (const island of JSON.parse(source.textContent) as IslandData[]) hydrateIsland(config, island);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run, { once: true });
  else run();
}
