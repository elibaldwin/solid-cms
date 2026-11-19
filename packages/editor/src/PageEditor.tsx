import { breakpointsOf, type Block, type CmsConfig } from "@cms/core";
import { PREVIEW_BRIDGE, PREVIEW_READY, type PreviewBridge, type PreviewDoc } from "@cms/solid";
import { For, Match, Show, Switch, onSettled } from "solid-js";
import type { EditorApi } from "./api";
import { startDrag } from "./drag";
import { PropsPanel } from "./PropsPanel";
import type { Router } from "./router";
import { createSession, type Session, type SessionState } from "./session";
import { StylePanel } from "./StylePanel";

function Outline(props: { config: CmsConfig; blocks: Block[]; session: Session; frame: () => HTMLIFrameElement | undefined }) {
  const state = () => props.session.state;
  const dropMark = (key: string) => {
    const drop = state().outlineDrop;
    return drop?.key === key ? (drop.ok ? drop.where : "refused") : undefined;
  };
  return (
    <ul class="cms-outline">
      <For each={props.blocks}>
        {(block) => (
          <li>
            <button
              type="button"
              data-outline-block={block.id}
              data-drop={dropMark(block.id)}
              aria-current={state().selected === block.id ? "true" : "false"}
              onClick={() => props.session.select(block.id)}
              onPointerDown={startDrag(props.session, props.frame, () => ({ type: block.type, id: block.id }))}
            >
              {block.type}
            </button>
            <For each={Object.keys(props.config.components.get(block.type)?.slots ?? {})}>
              {(slot) => (
                <div class="cms-slot">
                  <button
                    type="button"
                    class="cms-slot-name"
                    data-outline-slot={`${block.id}/${slot}`}
                    data-drop={dropMark(`${block.id}/${slot}`)}
                    aria-pressed={state().target?.parent === block.id && state().target?.slot === slot ? "true" : "false"}
                    aria-label={`Add into ${block.type} ${slot}`}
                    onClick={() => props.session.setTarget(block.id, slot)}
                  >
                    {slot}
                  </button>
                  <Outline config={props.config} blocks={block.slots?.[slot] ?? []} session={props.session} frame={props.frame} />
                </div>
              )}
            </For>
          </li>
        )}
      </For>
    </ul>
  );
}

const saveLabels: Record<SessionState["save"], string> = {
  clean: "No changes",
  dirty: "Unsaved changes",
  saving: "Saving…",
  saved: "Draft saved",
  failed: "Not saved",
};

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

/** The visual editor for one page: outline, palette, live preview, props and styles, around one editing session. */
export function PageEditor(props: { id: string; config: CmsConfig; api: EditorApi; router: Router; basePath: string; previewUrl: string }) {
  const session = createSession(() => ({ id: props.id, config: props.config, api: props.api }));
  const state = session.state;
  let frame: HTMLIFrameElement | undefined;

  onSettled(() => {
    let active = true;
    const stop: (() => void)[] = [];
    const preview = new Promise<PreviewBridge>((resolve) => {
      const take = () => {
        const found = (frame?.contentWindow as unknown as Record<string, PreviewBridge | undefined> | null)?.[PREVIEW_BRIDGE];
        if (found) resolve(found);
      };
      const onMessage = (event: MessageEvent) => {
        if (event.source === frame?.contentWindow && event.data === PREVIEW_READY) take();
      };
      window.addEventListener("message", onMessage);
      stop.push(() => window.removeEventListener("message", onMessage));
      take();
    });

    const onKey = (event: KeyboardEvent) => {
      if (isTyping(event.target)) return;
      if (session.key({ key: event.key, meta: event.metaKey || event.ctrlKey, shift: event.shiftKey })) event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    stop.push(() => window.removeEventListener("keydown", onKey));

    void Promise.all([props.api.loadPage(props.id), preview]).then(async ([page, ready]) => {
      if (!active) return;
      if (!page) return session.missing();
      const { blocks, ...fields } = page.data;
      const doc: PreviewDoc = { type: page.type, fields, blocks: (blocks as Block[] | undefined) ?? [] };
      await session.attach(ready, doc, page.resolved);
      stop.push(
        ready.on((event) => {
          if (event.type === "select") session.select(event.block);
          if (event.type === "key") session.key(event);
          if (event.type === "drop") session.drop({ type: blockType(event.block), id: event.block }, event.target);
        }),
      );
    });

    return () => {
      active = false;
      for (const dispose of stop) dispose();
    };
  });

  const title = () => (state.doc?.fields.title as string | undefined) ?? "";
  // Sizing the preview to the breakpoint's minimum width shows exactly the layout the edited rules apply to.
  const frameWidth = () => breakpointsOf(props.config).find((candidate) => candidate.name === state.breakpoint)?.minWidth ?? "100%";
  const blockType = (id: string) => findType(state.doc?.blocks ?? [], id);
  const targetLabel = () => {
    if (state.target) return `into ${blockType(state.target.parent)} ${state.target.slot}`;
    return state.selected ? `after ${blockType(state.selected)}` : "at the end of the page";
  };

  return (
    <>
      <header class="cms-toolbar">
        <a {...props.router.link(props.basePath)}>← Pages</a>
        <h1>{title()}</h1>
        <button type="button" class="cms-quiet" disabled={state.undoable === 0} onClick={() => session.undo()}>
          Undo
        </button>
        <button type="button" class="cms-quiet" disabled={state.redoable === 0} onClick={() => session.redo()}>
          Redo
        </button>
        <button type="button" class="cms-quiet" disabled={!state.selected} onClick={() => session.duplicate()}>
          Duplicate
        </button>
        <button type="button" class="cms-quiet" disabled={!state.selected} onClick={() => session.remove()}>
          Delete
        </button>
        <span class="cms-status" role="status">
          {saveLabels[state.save]}
        </span>
        <button type="button" disabled={state.save !== "dirty" && state.save !== "failed"} onClick={() => void session.save()}>
          Save draft
        </button>
      </header>
      <Show when={state.message}>
        <p class="cms-message" role="alert">
          {state.message}
        </p>
      </Show>
      <Show when={state.issues.length > 0}>
        <ul class="cms-issues">
          <For each={state.issues}>
            {(issue) => (
              <li>
                {issue.path}: {issue.message}
              </li>
            )}
          </For>
        </ul>
      </Show>
      <div class="cms-workspace">
        <div class="cms-panel">
          <nav aria-label="Blocks">
            <h2>Blocks</h2>
            <Switch>
              <Match when={state.status === "loading"}>
                <p>Loading…</p>
              </Match>
              <Match when={state.status === "missing"}>
                <p>This page doesn't exist.</p>
              </Match>
              <Match when={state.doc}>{(doc) => <Outline config={props.config} blocks={doc().blocks} session={session} frame={() => frame} />}</Match>
            </Switch>
          </nav>
          <Show when={state.status === "ready"}>
            <section aria-label="Add block">
              <h2>Add {targetLabel()}</h2>
              <div class="cms-palette">
                <For each={session.addable()} fallback={<p>Nothing can be added here.</p>}>
                  {(name) => (
                    <button
                      type="button"
                      aria-label={`Add ${name}`}
                      onClick={() => session.add(name)}
                      onPointerDown={startDrag(session, () => frame, () => ({ type: name }))}
                    >
                      {name}
                    </button>
                  )}
                </For>
              </div>
            </section>
          </Show>
        </div>
        <div class="cms-canvas">
          <iframe ref={frame} src={props.previewUrl} title="Preview" style={{ width: frameWidth() }} />
        </div>
        <aside class="cms-panel" aria-label="Properties">
          <h2>Properties</h2>
          <Show when={session.selectedBlock()} fallback={<p>Select a block to edit it.</p>}>
            {(block) => (
              <Show when={props.config.components.get(block().type)}>
                {(def) => (
                  <>
                    <PropsPanel
                      fields={def().props}
                      block={block()}
                      onChange={(name, value) => session.dispatch({ type: "setProp", block: block().id, path: [name], value })}
                    />
                    <StylePanel
                      config={props.config}
                      block={block()}
                      breakpoint={state.breakpoint}
                      onBreakpoint={(breakpoint) => session.setBreakpoint(breakpoint)}
                      onChange={(condition, property, value) => session.dispatch({ type: "setStyle", block: block().id, condition, property, value })}
                    />
                  </>
                )}
              </Show>
            )}
          </Show>
        </aside>
      </div>
    </>
  );
}

function findType(blocks: readonly Block[], id: string): string {
  for (const block of blocks) {
    if (block.id === id) return block.type;
    for (const children of Object.values(block.slots ?? {})) {
      const found = findType(children, id);
      if (found) return found;
    }
  }
  return "";
}
