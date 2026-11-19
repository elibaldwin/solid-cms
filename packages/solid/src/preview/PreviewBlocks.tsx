import {
  applyDefaults,
  blockClass,
  emptyQueryResult,
  fieldsOf,
  hasStyles,
  isQuery,
  isRef,
  itemOf,
  presentProps,
  presentValue,
  resolveRichText,
  resolvedValue,
  type AnyField,
  type Block,
  type CmsConfig,
  type ResolvedRefs,
  type RichTextDoc,
} from "@cms/core";
import type { JSX } from "@solidjs/web";
import { For, Show, children, createComponent, createEffect, createMemo, mapArray, onCleanup, untrack } from "solid-js";
import type { AnyComponent } from "../component";
import type { BlockRegistry } from "./registry";

type Config = CmsConfig<AnyComponent>;

interface PreviewContext {
  config: Config;
  /** Resolved reference data by content path. A store, so a newly resolved reference updates only its readers. */
  resolved: ResolvedRefs;
  registry: BlockRegistry;
  /** Name of the block-tree field being rendered. It prefixes content paths. */
  field: string;
  /** A counter per block id. Raising one rebuilds that block's DOM from the store. */
  remount?: Record<string, number>;
}

const hasRefs = (field: AnyField): boolean => {
  // Rich text may hold links to pages, images and embedded blocks with references of their own.
  if (isRef(field) || field.kind === "link" || field.kind === "richText") return true;
  const item = itemOf(field);
  if (item) return hasRefs(item);
  return Object.values(fieldsOf(field) ?? {}).some(hasRefs);
};

/** A copy of a stored value in which every reference is replaced by its resolved data. */
function materialize(config: Config, field: AnyField, value: unknown, path: string, resolved: ResolvedRefs): unknown {
  if (value === undefined || value === null) return value;
  if (field.kind === "richText") return resolveRichText(config, value as RichTextDoc, path, resolved);
  if (isRef(field)) return resolvedValue(field.kind === "refs" ? "refs" : "ref", value, resolved[path]);
  if (field.kind === "link") return resolvedValue("link", value, resolved[path]);
  const item = itemOf(field);
  if (item && Array.isArray(value)) return value.map((entry, index) => materialize(config, item, entry, `${path}.${index}`, resolved));
  const nested = fieldsOf(field);
  if (nested && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return Object.fromEntries(Object.entries(nested).map(([name, child]) => [name, materialize(config, child, record[name], `${path}.${name}`, resolved)]));
  }
  return value;
}

/**
 * Draws a block that is embedded in rich text, with the component production uses. Its references are already
 * resolved: it arrives as part of the text's resolved copy. It is not in the registry, so it is edited through the text.
 */
export function renderEmbed(config: Config, block: Block): JSX.Element {
  const def = config.components.get(block.type);
  if (!def) return undefined;
  const values = presentProps(def.props, applyDefaults(def.props, block.props ?? {}));
  // As with a block on the page: a component isn't handed less than it requires, such as a reference that is still on its way.
  const missing = Object.entries(def.props)
    .filter(([name, field]) => field.options.required && field.options.default === undefined && (values[name] === undefined || values[name] === null))
    .map(([name]) => name);
  if (missing.length > 0) return <div data-cms-placeholder="">{`${block.type}: choose ${missing.join(", ")}`}</div>;
  const content = createComponent(def.impl, values);
  return def.wrapper ? <div>{content}</div> : content;
}

/**
 * Renders one block. A plain function, not a component: it runs once per block inside a list owner,
 * and `block` is the store's own object for that block.
 */
function previewBlock(block: Block, context: PreviewContext): JSX.Element {
  // A block's id and type never change; a different component is a different block.
  const { id, type } = untrack(() => ({ id: block.id, type: block.type }));
  const def = context.config.components.get(type);
  // A block whose component is gone is shown as a placeholder, so it can be seen, selected and removed.
  if (!def) {
    const placeholder = (<div data-cms-placeholder="" data-cms-unknown={type}>{`Unknown component "${type}". It is left out of the published page.`}</div>) as Node;
    const nodes = [placeholder];
    context.registry.set(id, nodes);
    onCleanup(() => context.registry.delete(id, nodes));
    return placeholder as unknown as JSX.Element;
  }

  // Each prop is a getter over the store, so an edit reaches only the DOM that reads that prop.
  const blockProps: Record<string, unknown> = {};
  for (const [name, field] of Object.entries(def.props)) {
    const stored = () => presentValue(field, block.props[name] ?? field.options.default);
    const path = `${context.field}/${id}/${name}`;
    if (isQuery(field)) {
      // Nothing is stored for a query: its result arrives with the resolved data, and is an empty list until it does.
      const empty = emptyQueryResult();
      Object.defineProperty(blockProps, name, { get: () => context.resolved[path]?.[0] ?? empty, enumerable: true });
    } else if (hasRefs(field)) {
      const resolved = createMemo(() => materialize(context.config, field, stored(), path, context.resolved));
      Object.defineProperty(blockProps, name, { get: resolved, enumerable: true });
    } else Object.defineProperty(blockProps, name, { get: stored, enumerable: true });
  }
  for (const name of Object.keys(def.slots)) {
    const content = mapArray(
      () => block.slots?.[name] ?? [],
      (child) => previewBlock(child, context),
    );
    Object.defineProperty(blockProps, name, { get: content, enumerable: true });
  }

  // The class is derived from the block id, exactly as production derives it, and appears once the block has styles.
  const generatedClass = () => (hasStyles(block) ? blockClass(id) : undefined);
  if (!def.wrapper) Object.defineProperty(blockProps, "class", { get: generatedClass, enumerable: true });

  // A block that lacks a required value (a reference not chosen yet) can't be handed to its component.
  const missing = createMemo(() =>
    Object.entries(def.props)
      .filter(([name, field]) => field.options.required && field.options.default === undefined && (blockProps[name] === undefined || blockProps[name] === null))
      .map(([name]) => name),
  );
  const content = () => (def.wrapper ? <div class={generatedClass()}>{createComponent(def.impl, blockProps)}</div> : createComponent(def.impl, blockProps));
  const rendered = children(() => (
    <Show when={missing().length === 0} fallback={<div data-cms-placeholder="">{`${type}: choose ${missing().join(", ")}`}</div>}>
      <Show when={(context.remount?.[id] ?? 0) + 1} keyed>
        {(_generation) => content()}
      </Show>
    </Show>
  ));
  createEffect(
    () => rendered.toArray().filter((node): node is Node => node instanceof Node),
    (nodes) => {
      context.registry.set(id, nodes);
      return () => context.registry.delete(id, nodes);
    },
  );
  return rendered as unknown as JSX.Element;
}

/**
 * Renders a block tree held in a Solid store, on the client, with the same components production uses.
 * It adds no elements or attributes: block-to-node links live in the registry.
 */
export function PreviewBlocks(props: {
  config: Config;
  blocks: Block[];
  resolved: ResolvedRefs;
  registry: BlockRegistry;
  field?: string;
  remount?: Record<string, number>;
}): JSX.Element {
  const context = untrack(() => ({
    config: props.config,
    resolved: props.resolved,
    registry: props.registry,
    field: props.field ?? "blocks",
    remount: props.remount,
  }));
  return <For each={props.blocks}>{(block) => previewBlock(block, context)}</For>;
}
