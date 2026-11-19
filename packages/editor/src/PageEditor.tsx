import { applyOp, breakpointsOf, findBlock, type Block, type CmsConfig, type Issue, type Op, type ResolvedRefs } from "@cms/core";
import { PREVIEW_BRIDGE, PREVIEW_READY, type PreviewBridge, type PreviewDoc } from "@cms/solid";
import { For, Match, Show, Switch, createMemo, createStore, onSettled, snapshot } from "solid-js";
import type { EditorApi } from "./api";
import { PropsPanel } from "./PropsPanel";
import type { Router } from "./router";
import { StylePanel } from "./StylePanel";

interface State {
  status: "loading" | "ready" | "missing";
  doc: PreviewDoc | null;
  resolved: ResolvedRefs;
  selected: string | null;
  /** The breakpoint whose styles are being edited. The preview is sized to it. "" is the base. */
  breakpoint: string;
  save: "clean" | "dirty" | "saving" | "saved" | "failed";
  issues: Issue[];
}

function Outline(props: { blocks: Block[]; selected: string | null; onSelect: (id: string) => void }) {
  return (
    <ul class="cms-outline">
      <For each={props.blocks}>
        {(block) => (
          <li>
            <button type="button" aria-current={props.selected === block.id ? "true" : "false"} onClick={() => props.onSelect(block.id)}>
              {block.type}
            </button>
            <For each={Object.values(block.slots ?? {})}>
              {(children) => <Outline blocks={children} selected={props.selected} onSelect={props.onSelect} />}
            </For>
          </li>
        )}
      </For>
    </ul>
  );
}

const saveLabels: Record<State["save"], string> = {
  clean: "No changes",
  dirty: "Unsaved changes",
  saving: "Saving…",
  saved: "Draft saved",
  failed: "Not saved",
};

/** The visual editor for one page: outline, live preview and props panel around a single document store. */
export function PageEditor(props: { id: string; config: CmsConfig; api: EditorApi; router: Router; basePath: string; previewUrl: string }) {
  const [state, setState] = createStore<State>({ status: "loading", doc: null, resolved: {}, selected: null, breakpoint: "", save: "clean", issues: [] });
  let frame: HTMLIFrameElement | undefined;
  let bridge: PreviewBridge | undefined;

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

    void Promise.all([props.api.loadPage(props.id), preview]).then(async ([page, ready]) => {
      if (!active) return;
      if (!page) {
        setState((draft) => {
          draft.status = "missing";
        });
        return;
      }
      const { blocks, ...fields } = page.data;
      const doc: PreviewDoc = { type: page.type, fields, blocks: (blocks as Block[] | undefined) ?? [] };
      bridge = ready;
      await ready.load(doc, page.resolved);
      stop.push(
        ready.on((event) => {
          if (event.type !== "select") return;
          setState((draft) => {
            draft.selected = event.block;
          });
        }),
      );
      setState((draft) => {
        draft.doc = doc;
        draft.resolved = page.resolved;
        draft.status = "ready";
      });
    });

    return () => {
      active = false;
      for (const dispose of stop) dispose();
    };
  });

  // Every edit is one operation, applied to this store and to the preview's.
  const dispatch = (op: Op) => {
    setState((draft) => {
      if (!draft.doc) return;
      applyOp(draft.doc, op);
      draft.save = "dirty";
    });
    bridge?.apply(op);
  };

  const select = (id: string) => {
    setState((draft) => {
      draft.selected = id;
    });
    bridge?.select(id);
  };

  const save = async () => {
    if (!state.doc) return;
    const data = { ...(snapshot(state.doc.fields) as Record<string, unknown>), blocks: snapshot(state.doc.blocks) };
    setState((draft) => {
      draft.save = "saving";
    });
    const result = await props.api.saveDraft(props.id, data);
    setState((draft) => {
      draft.save = result.ok ? "saved" : "failed";
      draft.issues = result.ok ? [] : result.issues;
    });
  };

  const selectedBlock = createMemo(() => (state.doc && state.selected ? findBlock(state.doc.blocks, state.selected) : undefined));
  const title = () => (state.doc?.fields.title as string | undefined) ?? "";
  // Sizing the preview to the breakpoint's minimum width shows exactly the layout the edited rules apply to.
  const frameWidth = () => breakpointsOf(props.config).find((candidate) => candidate.name === state.breakpoint)?.minWidth ?? "100%";

  return (
    <>
      <header class="cms-toolbar">
        <a {...props.router.link(props.basePath)}>← Pages</a>
        <h1>{title()}</h1>
        <span class="cms-status" role="status">
          {saveLabels[state.save]}
        </span>
        <button type="button" disabled={state.save !== "dirty" && state.save !== "failed"} onClick={() => void save()}>
          Save draft
        </button>
      </header>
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
        <nav class="cms-panel" aria-label="Blocks">
          <h2>Blocks</h2>
          <Switch>
            <Match when={state.status === "loading"}>
              <p>Loading…</p>
            </Match>
            <Match when={state.status === "missing"}>
              <p>This page doesn't exist.</p>
            </Match>
            <Match when={state.doc}>{(doc) => <Outline blocks={doc().blocks} selected={state.selected} onSelect={select} />}</Match>
          </Switch>
        </nav>
        <div class="cms-canvas">
          <iframe ref={frame} src={props.previewUrl} title="Preview" style={{ width: frameWidth() }} />
        </div>
        <aside class="cms-panel" aria-label="Properties">
          <h2>Properties</h2>
          <Show when={selectedBlock()} fallback={<p>Select a block to edit it.</p>}>
            {(block) => (
              <Show when={props.config.components.get(block().type)}>
                {(def) => (
                  <>
                    <PropsPanel
                      fields={def().props}
                      block={block()}
                      onChange={(name, value) => dispatch({ type: "setProp", block: block().id, path: [name], value })}
                    />
                    <StylePanel
                      config={props.config}
                      block={block()}
                      breakpoint={state.breakpoint}
                      onBreakpoint={(breakpoint) =>
                        setState((draft) => {
                          draft.breakpoint = breakpoint;
                        })
                      }
                      onChange={(condition, property, value) => dispatch({ type: "setStyle", block: block().id, condition, property, value })}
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
