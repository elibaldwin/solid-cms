import { FRAGMENT, FRAGMENT_SLOT, walkBlocks, type Block, type CmsConfig } from "@cms/core";
import { Hydration, NoHydration, createComponent, untrack, type Component } from "solid-js";
import { isServer, type JSX } from "@solidjs/web";
import { blockAttributes, blockValues, missingRequired } from "./block";
import type { AnyComponent, SlotContent } from "./component";
import { EmbedContext } from "./embeds";
import { blockMarks, markFirst } from "./marks";
import { ISLAND_DATA_ID, islandData, islandRenderId, scriptJson, type IslandData } from "./islands";

type Config = CmsConfig<AnyComponent>;

function slotProps(config: Config, block: Block, render: (child: Block) => JSX.Element): Record<string, SlotContent> {
  const def = config.components.get(block.type);
  const out: Record<string, SlotContent> = {};
  for (const name of Object.keys(def?.slots ?? {})) out[name] = (block.slots?.[name] ?? []).map(render);
  return out;
}

/**
 * A static block's props, with each slot drawn where the component places it: under the component, so a context it
 * provides reaches the blocks in its slots, as it does in the preview. Each slot is drawn once.
 */
function withLazySlots(config: Config, block: Block, values: Record<string, unknown>): Record<string, unknown> {
  const props = { ...values };
  for (const name of Object.keys(config.components.get(block.type)?.slots ?? {})) {
    let drawn: SlotContent | undefined;
    Object.defineProperty(props, name, { enumerable: true, get: () => (drawn ??= (block.slots?.[name] ?? []).map((child) => renderBlock(config, child))) });
  }
  return props;
}

// Published trees are plain data that never changes, so blocks are rendered by plain function calls.
function renderBlock(config: Config, block: Block): JSX.Element {
  const drawn = drawBlock(config, block);
  return blockMarks() && block.type !== FRAGMENT ? markFirst(drawn, { "data-fid-id": block.id, "data-fid-c": block.type }) : drawn;
}

function drawBlock(config: Config, block: Block): JSX.Element {
  // A fragment is its blocks, which the fetcher put in the instance: in the same tree, with nothing around them.
  if (block.type === FRAGMENT) return renderBlocks(config, block.slots?.[FRAGMENT_SLOT] ?? []);
  const def = config.components.get(block.type);
  if (!def) return undefined;
  const values = blockValues(config, block);
  // A block that lacks a required value is left out, as the preview shows it: its component isn't handed less than it requires.
  if (missingRequired(def.props, values).length > 0) return undefined;
  const wrap = (content: JSX.Element) => (def.wrapper ? <div {...blockAttributes(config, block, block.id)}>{content}</div> : content);
  if (def.mode === "interactive") {
    const slots = slotProps(config, block, (child) => <NoHydration>{renderBlock(config, child)}</NoHydration>);
    // An island's client has no registry to draw embedded blocks with, so its server render draws none either.
    return wrap(
      <Hydration id={islandRenderId(block.id)}>
        <EmbedContext value={null}>{createComponent(def.impl, { ...values, ...slots })}</EmbedContext>
      </Hydration>,
    );
  }
  return wrap(createComponent(def.impl, withLazySlots(config, block, values)));
}

function renderBlocks(config: Config, blocks: readonly Block[]): JSX.Element {
  return blocks.map((block) => renderBlock(config, block));
}

/** Whether a published tree needs any client JavaScript. */
export function hasInteractiveBlocks(config: Config, blocks: readonly Block[]): boolean {
  for (const block of walkBlocks(blocks)) if (config.components.get(block.type)?.mode === "interactive") return true;
  return false;
}

function collectIslands(config: Config, blocks: readonly Block[]): IslandData[] {
  const islands: IslandData[] = [];
  for (const block of walkBlocks(blocks)) {
    const def = config.components.get(block.type);
    if (def?.mode !== "interactive") continue;
    const values = blockValues(config, block);
    if (missingRequired(def.props, values).length === 0) islands.push(islandData(block, values));
  }
  return islands;
}

/**
 * Renders a published block tree. Static blocks become plain HTML with no hydration keys.
 * Each interactive block is a hydration island, described in one JSON script for the client.
 */
/** The types of the blocks in a tree that no registered component draws. Content can outlive a component's removal. */
export function unknownComponents(config: Config, blocks: readonly Block[]): string[] {
  const unknown = new Set<string>();
  for (const block of walkBlocks(blocks)) if (!config.components.has(block.type)) unknown.add(block.type);
  return [...unknown].sort();
}

export function PublishedBlocks(props: {
  config: Config;
  blocks: readonly Block[];
  /** Names this tree when a page renders more than one (a header fragment, the page, a footer), so each has its own list of islands. */
  name?: string;
}): JSX.Element {
  // A block whose component is gone is left out, and the page still renders. It is said once per render, not once per block.
  const unknown = untrack(() => unknownComponents(props.config, props.blocks));
  if (unknown.length > 0) console.error(`Skipped blocks of unknown component${unknown.length > 1 ? "s" : ""} ${unknown.map((name) => `"${name}"`).join(", ")}. Register the component again, or remove it with a migration.`);
  return (
    <NoHydration>
      <Embeds config={props.config}>{renderBlocks(props.config, props.blocks)}</Embeds>
      {islandScript(collectIslands(props.config, props.blocks), props.name)}
    </NoHydration>
  );
}

/**
 * Lets rich text under it draw its embedded blocks with the config's components. `PublishedBlocks` does this for a
 * page's blocks; a host wraps the rest of a page in it when it renders an entry's rich text itself.
 */
export function Embeds(props: { config: Config; children: JSX.Element }): JSX.Element {
  // A config is fixed for the life of a render.
  const config = untrack(() => props.config);
  return <EmbedContext value={(block) => renderBlock(config, block)}>{props.children}</EmbedContext>;
}

/**
 * A component a page's shell draws from the page's own fields, made an island as an interactive block is (its
 * hydration id, and its own list of islands), so its script runs on the published page (TOP-1). `type` names it in the
 * site's islands map, and `id` stands for a block's id. In the editor's preview, drawn in the browser, it is drawn
 * directly and follows its props as they change. The host's `blocks` option counts a block of that type for the page,
 * so the page loads its client script.
 */
export function PageIsland(props: { id: string; type: string; impl: Component<Record<string, unknown>>; props: Record<string, unknown> }): JSX.Element {
  const [id, type, impl, values] = untrack(() => [props.id, props.type, props.impl, props.props] as const);
  const served = () => {
    const plain = untrack(() => ({ ...values }));
    return (
      <NoHydration>
        <Hydration id={islandRenderId(id)}>
          <EmbedContext value={null}>{createComponent(impl, plain)}</EmbedContext>
        </Hydration>
        {islandScript([{ id, type, props: plain, slots: {} }], id)}
      </NoHydration>
    );
  };
  return <>{isServer ? served() : createComponent(impl, values)}</>;
}

function islandScript(islands: IslandData[], name?: string): JSX.Element {
  if (islands.length === 0) return undefined;
  return (
    <script type="application/json" id={name ? `${ISLAND_DATA_ID}-${name}` : ISLAND_DATA_ID}>
      {scriptJson(islands)}
    </script>
  );
}
