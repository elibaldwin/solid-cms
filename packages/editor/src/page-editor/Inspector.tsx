import { FRAGMENT, validateBlocks, validateEntry, type Block, type FragmentParam, type Issue } from "@cms/core";
import type { RichEditor } from "@cms/richtext";
import type { PreviewBridge } from "@cms/solid";
import { EmptyState, Section, Skeleton, Tabs } from "@cms/ui";
import { Component, MousePointerClick } from "@cms/ui/icons";
import { For, Loading, Match, Show, Switch, createMemo, type Accessor, untrack } from "solid-js";
import { extensionsOf, type EditorContext } from "../extensions";
import type { FieldContext } from "../fields/FieldInput";
import { followedBlock, followedFields } from "../fields/followed";
import { componentLabel } from "../shell/labels";
import { useEnv } from "../shell/env";
import { AnchorField } from "./AnchorField";
import { FragmentParams, InstancePanel } from "./FragmentPanel";
import { FieldAction } from "./FieldAction";
import { PropsPanel } from "./PropsPanel";
import type { Session } from "./session";
import { StylePanel } from "./style/StylePanel";
import { breakpointsPx } from "./viewport";

export type InspectorTab = "content" | "style" | "page";

/** The selected block when it is a fragment instance. */
export const selectedInstance = (session: Session): Block | undefined => {
  const block = session.selectedBlock();
  return block?.type === FRAGMENT ? block : undefined;
};

/**
 * The inspector: the selected block's content and style, or the page's own fields and plugins' panels. Each field
 * is checked with the validators the server runs on save, as it is edited.
 */
export function Inspector(props: {
  session: Session;
  tab: InspectorTab;
  onTab: (tab: InspectorTab) => void;
  bridge: Accessor<PreviewBridge | undefined>;
  scheme: string;
  /** Rich text being edited in place on the canvas: its toolbar is the one in the Content tab. */
  canvasRich: Accessor<{ block: string | null; prop: string; editor: RichEditor } | null>;
  context: EditorContext;
  isFragment: boolean;
  /** The entry being edited. */
  id: string;
  /** "Edit fragment" in place. Inside a fragment there is no page to leave on the canvas. */
  onEditFragment: ((instance: Block) => void) | undefined;
  onOpenFragment: (instance: Block) => void;
}) {
  const env = useEnv();
  // One session for the component's life.
  const session = untrack(() => props.session);
  const state = session.state;
  const relative = (issues: Issue[], prefix: string) =>
    issues.filter((issue) => issue.path.startsWith(prefix)).map((issue) => ({ ...issue, path: issue.path.slice(prefix.length) }));
  const blockIssues = createMemo(() => {
    const block = session.selectedBlock();
    return block ? relative(validateBlocks(env.config, [followedBlock(env.config, block as Block)]), `blocks/${block.id}/`) : [];
  });
  const pageIssues = createMemo(() =>
    state.doc ? validateEntry(env.config, state.doc.type, { ...followedFields(state.doc.fields as Record<string, unknown>, env.config.types.get(state.doc.type)?.fields ?? {}), blocks: [] }) : [],
  );
  // What field inputs are given, as two objects that last as long as the editor does. Made anew on every edit, they
  // would look like a new config and API to every picker, and each would ask the server again for what it has.
  const pageContext: FieldContext = {
    config: env.config,
    api: env.api,
    get issues() {
      return pageIssues();
    },
    values: () => state.doc?.fields ?? {},
    // A page field's rich text edited on the canvas has its toolbar here (INLINE-1).
    rich(path) {
      const editing = props.canvasRich();
      return editing && editing.block === null && editing.prop === path ? editing.editor : undefined;
    },
  };
  const blockContext: FieldContext = {
    config: env.config,
    api: env.api,
    get issues() {
      return blockIssues();
    },
    rich(path) {
      const editing = props.canvasRich();
      return editing && editing.block === state.selected && editing.prop === path ? editing.editor : undefined;
    },
  };
  const pageFields = () => {
    const { blocks: _blocks, ...fields } = env.config.types.get(state.doc?.type ?? "")?.fields ?? {};
    // A fragment's parameters are chosen on its blocks, and listed under its name.
    if (props.isFragment) delete (fields as Record<string, unknown>).params;
    return fields;
  };
  // For a block inside the fragment being edited: which of its props are parameters, each leading to its entry (PARAM-3).
  const paramsOf = (block: Block) => ({
    has: (name: string) => ((state.doc?.fields.params as FragmentParam[] | undefined) ?? []).some((param) => param.block === block.id && param.prop === name),
    open: (name: string) => {
      props.onTab("page");
      requestAnimationFrame(() => document.querySelector<HTMLInputElement>(`.cms-param-row[data-param="${CSS.escape(`${block.id}/${name}`)}"] input`)?.focus());
    },
  });
  return (
    <Tabs
      label="Inspector"
      fill
      value={props.tab}
      onChange={props.onTab}
      tabs={[
        { value: "content", label: "Content", badge: blockIssues().length > 0 ? String(blockIssues().length) : undefined },
        { value: "style", label: "Style" },
        { value: "page", label: props.isFragment ? "Fragment" : "Page", badge: pageIssues().length > 0 ? String(pageIssues().length) : undefined },
      ]}
    >
      <Switch>
        <Match when={state.status !== "ready"}>
          <div class="cms-pad">
            <Skeleton lines={4} />
          </div>
        </Match>
        <Match when={props.tab === "page"}>
          <div class="cms-inspector-fields">
            <PropsPanel
              context={pageContext}
              fields={pageFields()}
              values={state.doc?.fields ?? {}}
              entry="made"
              onChange={(path, value) => session.dispatch({ type: "setField", path, value })}
              after={(name) => (
                <For each={props.isFragment ? [] : extensionsOf(env.config).actions.filter((action) => action.field === name)}>{(action) => <FieldAction action={action} context={props.context} />}</For>
              )}
            />
          </div>
          <Show when={props.isFragment}>
            <FragmentParams session={session} config={env.config} />
          </Show>
          <For each={props.isFragment ? [] : extensionsOf(env.config).panels}>
            {(panel) => (
              <Section title={panel.title}>
                <Loading fallback={<Skeleton lines={2} />}>
                  <panel.component {...props.context} />
                </Loading>
              </Section>
            )}
          </For>
        </Match>
        <Match when={selectedInstance(props.session)}>
          {(instance) => (
            <Show
              when={props.tab === "content"}
              fallback={<EmptyState size="sm" icon={Component} title="Styled in the fragment" description="This copy can't be styled separately. Edit the fragment to change how it looks everywhere it's used." />}
            >
              <InstancePanel session={session} block={instance()} context={blockContext} onEdit={props.onEditFragment ? () => props.onEditFragment!(instance()) : undefined} onOpen={() => props.onOpenFragment(instance())} />
            </Show>
          )}
        </Match>
        <Match when={session.selectedBlock()}>
          {(block) => (
            <Show when={env.config.components.get(block().type)}>
              {(def) => (
                <Show
                  when={props.tab === "content"}
                  fallback={
                    <StylePanel
                      config={env.config}
                      block={block()}
                      breakpoint={state.breakpoint}
                      breakpoints={breakpointsPx(env.config)}
                      onBreakpoint={(breakpoint) => session.setBreakpoint(breakpoint)}
                      width={state.viewport.width}
                      label={componentLabel(env.config, block().type)}
                      left={state.breakpointLeft}
                      rules={env.config.stylesFor({ user: env.user() ?? null, type: state.doc?.type ?? "", component: block().type })}
                      bridge={props.bridge()}
                      viewKey={`${state.viewport.width}x${state.viewport.height}/${props.scheme}`}
                      onChange={(condition, values) => session.dispatch({ type: "setStyles", block: block().id, condition, values })}
                      onVariant={(variant) => session.dispatch({ type: "setAttr", block: block().id, name: "variant", value: variant })}
                      actions={{ copy: () => session.copyStyles(), paste: () => session.pasteStyles(), canPaste: state.styleClipboard, clear: () => session.clearStylesAt(state.breakpoint) }}
                    />
                  }
                >
                  <div class="cms-inspector-fields">
                    <h2 class="cms-inspector-title">{componentLabel(env.config, block().type)}</h2>
                    <Show when={Object.keys(def().props).length === 0}>
                      <p class="cms-muted">This block has no fields. To change how it looks, use the Style tab.</p>
                    </Show>
                    <PropsPanel
                      context={blockContext}
                      fields={def().props}
                      values={block().props}
                      onChange={(path, value) => session.dispatch({ type: "setProp", block: block().id, path, value })}
                      params={props.isFragment ? paramsOf(block()) : undefined}
                      extra={{
                        group: "HTML",
                        content: () => <AnchorField block={block()} blocks={state.doc?.blocks ?? []} onChange={(value) => session.dispatch({ type: "setAttr", block: block().id, name: "anchor", value })} />,
                      }}
                    />
                  </div>
                </Show>
              )}
            </Show>
          )}
        </Match>
        <Match when={true}>
          <EmptyState size="sm" icon={MousePointerClick} title="Nothing selected" description="Click a block on the canvas or in the outline to edit it." />
        </Match>
      </Switch>
    </Tabs>
  );
}
