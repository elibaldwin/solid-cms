import {
  FRAGMENT,
  FRAGMENT_SEP,
  fragmentIdOf,
  overrideFor,
  overridesOf,
  withOverrides,
  type FragmentParam,
  applyDefaults,
  emptyQueryResult,
  fieldsOf,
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
import { For, Show, children, createComponent, createContext, createEffect, createMemo, createRoot, getOwner, mapArray, onCleanup, runWithOwner, untrack, useContext } from "solid-js";
import { blockAttributes, missingRequired, missingText } from "../block";
import { BlockKey, placeBlock } from "../edit";
import type { AnyComponent } from "../component";
import type { BlockRegistry } from "./registry";

type Config = CmsConfig<AnyComponent>;

type Owner = NonNullable<ReturnType<typeof getOwner>>;
type Fields = Record<string, object | undefined>;

// Solid keeps an owner's contexts in one object, under a name its builds don't share. It is found once, by reading a
// context from a stand-in owner that notes where it is looked for.
const Probe = createContext<object>({});
let contextsField: string | null | undefined;
function contextsOf(owner: Owner) {
  if (contextsField === undefined) {
    contextsField = null;
    const id = (Probe as unknown as { id: symbol }).id;
    // Each of its fields reads as 0 where Solid wants a number (its flags), and notes the context looked for in it.
    const noting = new Proxy({}, {
      get: (_, key) =>
        typeof key === "string"
          ? new Proxy({}, { get: (__, asked) => (asked === id ? void (contextsField = key) : asked === Symbol.toPrimitive ? () => 0 : undefined) })
          : undefined,
    });
    runWithOwner(noting as Owner, () => useContext(Probe));
  }
  return contextsField ? { fields: owner as unknown as Fields, key: contextsField } : undefined;
}

const UNLISTED: BlockRegistry = { set() {}, delete() {}, setGroup() {}, nodesOf: () => [], blockAt: () => undefined, rectOf: () => undefined };
/** What a second drawing of a block's slot is drawn with: it is the page's copy, not the block, so it isn't listed. */
const copyOf = (context: PreviewContext): PreviewContext => Object.create(context, { registry: { value: UNLISTED } }) as PreviewContext;

/** Gives an owner the contexts another sees. */
function takeContexts(to: Owner, from: Owner | null) {
  const target = contextsOf(to);
  const source = from && contextsOf(from);
  if (target && source) target.fields[target.key] = { ...target.fields[target.key], ...source.fields[source.key] };
}

interface PreviewContext {
  config: Config;
  /** Resolved reference data by content path. A store, so a newly resolved reference updates only its readers. */
  resolved: ResolvedRefs;
  registry: BlockRegistry;
  /** Name of the block-tree field being rendered. It prefixes content paths. */
  field: string;
  /** A counter per block id. Raising one rebuilds that block's DOM from the store. */
  remount?: Record<string, number>;
  /** The fragments the page uses, by id. A store, so an edit to a fragment reaches every place it is shown. */
  fragments: Record<string, PreviewFragment>;
  /** What the page itself resolved. Query results are here for blocks at any depth, under their full ids. */
  rootResolved: ResolvedRefs;
  rootField: string;
  /** Inside a fragment instance: the instance's id and a separator, which every block inside has in front of its own. */
  prefix: string;
  /** The fragments this one is inside of, so one that would contain itself draws nothing. */
  trail: readonly string[];
  /** Inside a fragment instance: the value the instance gives a parameter, and where its references were resolved. */
  override?: (block: Block, prop: string) => { value: unknown; path: string; resolved: ResolvedRefs } | undefined;
  /** Inside a fragment instance: a block's styles with the instance's style parameters applied. */
  stylesOf?: (block: Block) => Block["styles"];
  /** An empty fragment instance draws nothing, as on the published page, rather than a placeholder: a layout region. */
  bare?: boolean;
  /** The key of the block the blocks drawn with this are inside (SHEET-2). */
  parent?: string;
}

/** A fragment as the preview holds it. */
export interface PreviewFragment {
  name?: string;
  blocks: Block[];
  params: FragmentParam[];
  resolved: ResolvedRefs;
}

const NOTHING: ResolvedRefs = {};

/**
 * Draws a fragment instance: the fragment's own blocks in the instance's place, with nothing around them, each
 * reading the instance's parameter values before the fragment's own. The blocks are the fragment's store objects,
 * so an edit to the fragment shows in every instance at once.
 */
function previewFragment(block: Block, id: string, key: string, context: PreviewContext): JSX.Element {
  const fragmentId = createMemo(() => fragmentIdOf(block));
  const rendered = children(() => (
    <Show when={fragmentId()} keyed fallback={<div data-cms-placeholder="">Fragment: choose a fragment</div>}>
      {(fid) => {
        const fragment = () => (context.trail.includes(fid) ? undefined : context.fragments[fid]);
        // Written out, not spread: `resolved` is a live read of a store, and copying it here would read it once and too early.
        const inner: PreviewContext = {
          config: context.config,
          registry: context.registry,
          remount: context.remount,
          fragments: context.fragments,
          rootResolved: context.rootResolved,
          rootField: context.rootField,
          field: "blocks",
          prefix: key + FRAGMENT_SEP,
          parent: key,
          trail: [...context.trail, fid],
          ...(context.bare ? { bare: true } : {}),
          get resolved() {
            return context.fragments[fid]?.resolved ?? NOTHING;
          },
          override(child, prop) {
            const current = fragment();
            const value = current ? overrideFor(current, overridesOf(block), child, prop) : undefined;
            return value === undefined ? undefined : { value, path: `${context.field}/${id}/overrides/${child.id}/${prop}`, resolved: context.resolved };
          },
          stylesOf(child) {
            const current = fragment();
            return current ? withOverrides({ blocks: [{ ...child, slots: {} }], params: current.params }, overridesOf(block))[0]!.styles : child.styles;
          },
        };
        const content = mapArray(
          () => fragment()?.blocks ?? [],
          (child) => previewBlock(child, inner),
        );
        // A memo, not a <Show>: the list is a reactive value, and has to be read where a change to it is seen.
        const drawn = createMemo(() => ((fragment()?.blocks.length ?? 0) > 0 ? content() : context.bare ? undefined : <div data-cms-placeholder="">{fragment() ? "This fragment is empty." : "This fragment can't be shown."}</div>));
        return drawn as unknown as JSX.Element;
      }}
    </Show>
  ));
  createEffect(
    () => rendered.toArray().filter((node): node is Node => node instanceof Node),
    (nodes) => {
      context.registry.setGroup(key, nodes);
      return () => context.registry.delete(key, nodes);
    },
  );
  return rendered as unknown as JSX.Element;
}

const hasRefs = (field: AnyField): boolean => {
  // Rich text may hold links to pages, images and embedded blocks with references of their own.
  if (isRef(field) || field.kind === "link" || field.kind === "richText" || field.kind === "external") return true;
  const item = itemOf(field);
  if (item) return hasRefs(item);
  return Object.values(fieldsOf(field) ?? {}).some(hasRefs);
};

/** A copy of a stored value in which every reference is replaced by its resolved data. */
function materialize(config: Config, field: AnyField, value: unknown, path: string, resolved: ResolvedRefs): unknown {
  if (value === undefined || value === null) return value;
  if (field.kind === "richText") return resolveRichText(config, value as RichTextDoc, path, resolved);
  if (isRef(field)) return resolvedValue(field.kind === "refs" ? "refs" : "ref", value, resolved[path]);
  if (field.kind === "link") return resolvedValue("link", value, resolved[path], config.codePages);
  // An id in another system: what its source answered, once it has. Until then, nothing to show.
  if (field.kind === "external") return resolved[path]?.[0] ?? null;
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
  const missing = missingRequired(def.props, values);
  if (missing.length > 0) return <div data-cms-placeholder="">{missingText(block.type, missing)}</div>;
  const content = createComponent(def.impl, def.statics ? { ...values, children: createComponent(def.statics.draw, values) } : values);
  return def.wrapper ? <div>{content}</div> : content;
}

/**
 * Renders one block. A plain function, not a component: it runs once per block inside a list owner,
 * and `block` is the store's own object for that block.
 */
function previewBlock(block: Block, context: PreviewContext): JSX.Element {
  // A block's id and type never change; a different component is a different block.
  const { id, type } = untrack(() => ({ id: block.id, type: block.type }));
  // What the registry, the stylesheet and the query results know the block by: its id, after those of the instances it is inside.
  const key = context.prefix + id;
  onCleanup(placeBlock(key, context.parent));
  if (type === FRAGMENT) return previewFragment(block, id, key, context);
  const def = context.config.components.get(type);
  // A block whose component is gone is shown as a placeholder, so it can be seen, selected and removed.
  if (!def) {
    const placeholder = (<div data-cms-placeholder="" data-cms-unknown={type}>{`Unknown component "${type}". It won't appear on the published page.`}</div>) as Node;
    const nodes = [placeholder];
    context.registry.set(key, nodes);
    onCleanup(() => context.registry.delete(key, nodes));
    return placeholder as unknown as JSX.Element;
  }

  // Each prop is a getter over the store, so an edit reaches only the DOM that reads that prop.
  const blockProps: Record<string, unknown> = {};
  const releases: (() => void)[] = [];
  const blockOwner = getOwner();
  onCleanup(() => releases.forEach((release) => release()));
  for (const [name, field] of Object.entries(def.props)) {
    // Inside a fragment instance, a parameter the instance sets stands in for the fragment's own value.
    const given = () => context.override?.(block, name);
    const stored = () => presentValue(field, given()?.value ?? block.props[name] ?? field.options.default);
    const path = `${context.field}/${id}/${name}`;
    if (isQuery(field)) {
      // Nothing is stored for a query: its result arrives with the resolved data, and is an empty list until it does.
      const empty = emptyQueryResult();
      const asked = `${context.rootField}/${key}/${name}`;
      Object.defineProperty(blockProps, name, { get: () => context.rootResolved[asked]?.[0] ?? empty, enumerable: true });
    } else if (field.kind === "pageQuery") {
      // One of the page's own queries: resolved once for the page, the same for every block that reads it.
      const empty = emptyQueryResult();
      const asked = `${context.rootField}/$page/${(field as AnyField & { pageQuery: string }).pageQuery}`;
      Object.defineProperty(blockProps, name, { get: () => context.rootResolved[asked]?.[0] ?? empty, enumerable: true });
    } else if (hasRefs(field)) {
      // A parameter's references were resolved with the instance, under the instance's path.
      const resolved = createMemo(() => {
        const override = given();
        // Presented as production presents it: an image in one shape whatever its kind.
        return presentValue(field, materialize(context.config, field, given()?.value ?? block.props[name] ?? field.options.default, override?.path ?? path, override?.resolved ?? context.resolved));
      });
      Object.defineProperty(blockProps, name, { get: resolved, enumerable: true });
    } else Object.defineProperty(blockProps, name, { get: stored, enumerable: true });
  }
  const inside = Object.create(context, { parent: { value: key } }) as PreviewContext;
  const slotDrawings: { reader?: Owner }[][] = [];
  for (const name of Object.keys(def.slots)) {
    // A slot's blocks are made where the component reads them, under an owner that lives as long as the block: they see
    // the contexts the component gives them (a chart wrapper's, for its chart), as on the page (SAME-3), and keep their
    // nodes as the place reads them again. A component that draws a slot in two places (a chart and its description)
    // gets a copy in the second, as on the page. The first drawing is the block's, and a place that is drawn again
    // (its reader cleaned up and read anew) takes a drawing back before a copy is made.
    type Drawing = { content: () => JSX.Element[]; reader?: Owner };
    const drawings: Drawing[] = [];
    slotDrawings.push(drawings);
    const draw = (from: Owner | null, inner: PreviewContext) => {
      const holder = runWithOwner(blockOwner, () =>
        createRoot((dispose) => {
          releases.push(dispose);
          return getOwner()!;
        }),
      );
      takeContexts(holder, from);
      const content = runWithOwner(holder, () =>
        mapArray(
          () => block.slots?.[name] ?? [],
          (child) => previewBlock(child, inner),
        ),
      );
      const drawing: Drawing = { content };
      drawings.push(drawing);
      return drawing;
    };
    Object.defineProperty(blockProps, name, {
      get: () => {
        const reader = getOwner() ?? undefined;
        const drawing =
          drawings.find((each) => each.reader === reader) ??
          drawings.find((each) => !each.reader) ??
          draw(reader ?? null, drawings.length === 0 ? inside : copyOf(inside));
        drawing.reader = reader;
        if (reader) onCleanup(() => drawing.reader === reader && (drawing.reader = undefined));
        return drawing.content();
      },
      enumerable: true,
    });
  }

  // An interactive component's static part is drawn in the browser here, from the same props (ISLAND-5).
  const statics = def.statics;
  if (statics) Object.defineProperty(blockProps, "children", { get: () => createComponent(statics.draw, blockProps), enumerable: true });

  // The classes and anchor are derived from the block's id, variant and styles, exactly as production derives them.
  const attributes = createMemo(() => blockAttributes(context.config, { type: block.type, variant: block.variant, styles: context.stylesOf ? context.stylesOf(block) : block.styles, anchor: block.anchor }, key));
  if (!def.wrapper) {
    Object.defineProperty(blockProps, "class", { get: () => attributes().class, enumerable: true });
    Object.defineProperty(blockProps, "id", { get: () => attributes().id, enumerable: true });
  }

  // A block that lacks a required value (a reference not chosen yet) can't be handed to its component.
  const missing = createMemo(() => missingRequired(def.props, blockProps));
  // The component can ask whether its block is selected (useSelected). Drawn again, its drawings are the new one's: the
  // one before is about to go, though it hasn't yet.
  const component = () => {
    for (const drawings of slotDrawings) for (const drawing of drawings) drawing.reader = undefined;
    return createComponent(BlockKey, { value: key, get children() { return createComponent(def.impl, blockProps); } });
  };
  const content = () => (def.wrapper ? <div id={attributes().id} class={attributes().class}>{component()}</div> : component());
  const rendered = children(() => (
    <Show when={missing().length === 0} fallback={<div data-cms-placeholder="">{missingText(type, missing())}</div>}>
      <Show when={(context.remount?.[key] ?? 0) + 1} keyed>
        {(_generation) => content()}
      </Show>
    </Show>
  ));
  createEffect(
    () => rendered.toArray().filter((node): node is Node => node instanceof Node),
    (nodes) => {
      context.registry.set(key, nodes);
      return () => context.registry.delete(key, nodes);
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
  fragments?: Record<string, PreviewFragment>;
  /** An empty fragment instance draws nothing, as on the published page: for a layout region. */
  bare?: boolean;
}): JSX.Element {
  const context: PreviewContext = untrack(() => ({
    config: props.config,
    resolved: props.resolved,
    registry: props.registry,
    field: props.field ?? "blocks",
    remount: props.remount,
    fragments: props.fragments ?? {},
    rootResolved: props.resolved,
    rootField: props.field ?? "blocks",
    prefix: "",
    trail: [],
    ...(props.bare ? { bare: true } : {}),
  }));
  return <For each={props.blocks}>{(block) => previewBlock(block, context)}</For>;
}
