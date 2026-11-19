import { applyDefaults, blockClass, hasStyles, presentProps, walkBlocks, type Block, type CmsConfig } from "@cms/core";
import { Hydration, NoHydration, createComponent } from "solid-js";
import type { JSX } from "@solidjs/web";
import type { AnyComponent, SlotContent } from "./component";
import { ISLAND_DATA_ID, islandData, islandRenderId, scriptJson, type IslandData } from "./islands";

type Config = CmsConfig<AnyComponent>;

function slotProps(config: Config, block: Block, render: (child: Block) => JSX.Element): Record<string, SlotContent> {
  const def = config.components.get(block.type);
  const out: Record<string, SlotContent> = {};
  for (const name of Object.keys(def?.slots ?? {})) out[name] = (block.slots?.[name] ?? []).map(render);
  return out;
}

/** The values a block's component receives: props with defaults, plus the generated class when the block has styles. */
function blockValues(config: Config, block: Block): Record<string, unknown> {
  const def = config.components.get(block.type);
  const values = presentProps(def?.props ?? {}, applyDefaults(def?.props ?? {}, block.props));
  if (hasStyles(block) && !def?.wrapper) values.class = blockClass(block.id);
  return values;
}

// Published trees are plain data that never changes, so blocks are rendered by plain function calls.
function renderBlock(config: Config, block: Block): JSX.Element {
  const def = config.components.get(block.type);
  if (!def) return undefined;
  const values = blockValues(config, block);
  const wrap = (content: JSX.Element) => (def.wrapper ? <div class={hasStyles(block) ? blockClass(block.id) : undefined}>{content}</div> : content);
  if (def.mode === "interactive") {
    const slots = slotProps(config, block, (child) => <NoHydration>{renderBlock(config, child)}</NoHydration>);
    return wrap(<Hydration id={islandRenderId(block.id)}>{createComponent(def.impl, { ...values, ...slots })}</Hydration>);
  }
  const slots = slotProps(config, block, (child) => renderBlock(config, child));
  return wrap(createComponent(def.impl, { ...values, ...slots }));
}

const renderBlocks = (config: Config, blocks: readonly Block[]) => blocks.map((block) => renderBlock(config, block));

/** Whether a published tree needs any client JavaScript. */
export function hasInteractiveBlocks(config: Config, blocks: readonly Block[]): boolean {
  for (const block of walkBlocks(blocks)) if (config.components.get(block.type)?.mode === "interactive") return true;
  return false;
}

function collectIslands(config: Config, blocks: readonly Block[]): IslandData[] {
  const islands: IslandData[] = [];
  for (const block of walkBlocks(blocks)) {
    const def = config.components.get(block.type);
    if (def?.mode === "interactive") islands.push(islandData(block, blockValues(config, block)));
  }
  return islands;
}

/**
 * Renders a published block tree. Static blocks become plain HTML with no hydration keys.
 * Each interactive block is a hydration island, described in one JSON script for the client.
 */
export function PublishedBlocks(props: { config: Config; blocks: readonly Block[] }): JSX.Element {
  return (
    <NoHydration>
      {renderBlocks(props.config, props.blocks)}
      {islandScript(collectIslands(props.config, props.blocks))}
    </NoHydration>
  );
}

function islandScript(islands: IslandData[]): JSX.Element {
  if (islands.length === 0) return undefined;
  return (
    <script type="application/json" id={ISLAND_DATA_ID}>
      {scriptJson(islands)}
    </script>
  );
}
