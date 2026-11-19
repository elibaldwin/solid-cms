import { applyOp, initialValues, validateEntry, type CmsConfig, type Issue, type PropPath } from "@cms/core";
import { For, Show, createMemo, createStore, deep, onSettled, snapshot } from "solid-js";
import type { EditorApi, LoadedEntry, SaveResult } from "./api";
import { PropsPanel } from "./PropsPanel";
import type { Router } from "./router";

interface State {
  status: "loading" | "ready" | "missing";
  data: Record<string, unknown>;
  published: boolean;
  draft: boolean;
  usages: LoadedEntry["usages"];
  versions: LoadedEntry["versions"];
  /** What the server said about the last action. */
  issues: Issue[];
  note: string;
  viewing: { version: number; data: Record<string, unknown> } | null;
}

/** A form for one entry of a structured type, generated from the type's fields. With no id, it creates a new entry. */
export function EntryForm(props: { config: CmsConfig; api: EditorApi; router: Router; basePath: string; type: string; id: string | null }) {
  const [state, setState] = createStore<State>({
    status: "loading",
    data: {},
    published: false,
    draft: false,
    usages: [],
    versions: [],
    issues: [],
    note: "",
    viewing: null,
  });
  const listUrl = () => `${props.basePath}/content/${props.type}`;
  // Block trees are edited in the visual editor, not in a form.
  const fields = () => Object.fromEntries(Object.entries(props.config.types.get(props.type)?.fields ?? {}).filter(([, field]) => field.kind !== "blocks"));

  async function load(): Promise<void> {
    if (!props.id) {
      const data = initialValues(fields());
      setState((draft) => {
        draft.data = data;
        draft.status = "ready";
      });
      return;
    }
    const entry = await props.api.loadEntry(props.id);
    setState((draft) => {
      if (!entry) return void (draft.status = "missing");
      draft.data = entry.data;
      draft.published = entry.published;
      draft.draft = entry.draft;
      draft.usages = entry.usages;
      draft.versions = entry.versions;
      draft.viewing = null;
      draft.status = "ready";
    });
  }
  onSettled(() => void load());

  const change = (path: PropPath, value: unknown) =>
    setState((draft) => {
      applyOp({ fields: draft.data, blocks: [] }, { type: "setField", path, value });
      draft.note = "Unsaved changes";
    });
  // The same validators the server runs, on what is in the form now.
  const problems = createMemo(() => [...validateEntry(props.config, props.type, snapshot(deep(state.data)) as Record<string, unknown>), ...state.issues]);
  const current = () => snapshot(state.data) as Record<string, unknown>;

  /** Waits for a server action, shows its outcome, and reloads on success. */
  async function run(action: Promise<SaveResult>, done: string): Promise<boolean> {
    const result = await action;
    setState((draft) => {
      draft.issues = result.ok ? [] : result.issues;
      draft.note = result.ok ? done : "Not done";
    });
    if (result.ok) await load();
    return result.ok;
  }

  const save = async () => {
    if (props.id) return run(props.api.saveDraft(props.id, current()), "Draft saved");
    const created = await props.api.createEntry(props.type, current());
    if (created.ok) props.router.navigate(`${listUrl()}/${encodeURIComponent(created.id)}`);
    else setState((draft) => void ((draft.issues = created.issues), (draft.note = "Not done")));
    return created.ok;
  };
  const remove = async () => {
    const result = await props.api.deleteEntry(props.id!);
    if (result.ok) props.router.navigate(listUrl());
    else setState((draft) => void ((draft.issues = result.issues), (draft.note = "Not deleted")));
  };
  const view = async (version: number) => {
    const data = await props.api.loadVersion(props.id!, version);
    setState((draft) => {
      draft.viewing = data ? { version, data } : null;
    });
  };

  return (
    <div class="cms-form">
      <p>
        <a {...props.router.link(listUrl())}>← {props.type}</a>
      </p>
      <Show when={state.status === "ready"} fallback={<p>{state.status === "missing" ? "This entry doesn't exist." : "Loading…"}</p>}>
        <h1>{props.id ? `Edit ${props.type}` : `New ${props.type}`}</h1>
        <div class="cms-form-actions">
          <button type="button" onClick={() => void save()}>
            {props.id ? "Save draft" : "Create"}
          </button>
          <Show when={props.id}>
            <button type="button" onClick={() => void run(props.api.publishEntry(props.id!, current()), "Published")}>
              Publish
            </button>
            <button type="button" disabled={!state.published} onClick={() => void run(props.api.unpublishEntry(props.id!), "Unpublished")}>
              Unpublish
            </button>
            <button type="button" disabled={!state.published || !state.draft} onClick={() => void run(props.api.discardDraft(props.id!).then(() => ({ ok: true as const })), "Draft discarded")}>
              Discard draft
            </button>
            <button type="button" onClick={() => void remove()}>
              Delete
            </button>
          </Show>
          <span role="status">
            {state.note || (props.id ? (state.published ? (state.draft ? "Published, with draft changes" : "Published") : "Draft") : "")}
          </span>
        </div>
        <Show when={state.issues.length > 0}>
          <ul class="cms-issues" aria-label="Problems">
            <For each={state.issues}>
              {(issue) => (
                <li>
                  {issue.path}: {issue.message}
                </li>
              )}
            </For>
          </ul>
        </Show>

        <PropsPanel context={{ config: props.config, api: props.api, issues: problems() }} fields={fields()} values={state.data} onChange={change} />

        <Show when={props.id}>
          <section aria-label="Where used">
            <h2>Where used</h2>
            <ul>
              <For each={state.usages} fallback={<li class="cms-empty">Nothing references this entry.</li>}>
                {(usage) => (
                  <li>
                    {usage.type} "{usage.id}" ({usage.stage}) at {usage.path}
                  </li>
                )}
              </For>
            </ul>
          </section>
          <section aria-label="Versions">
            <h2>Versions</h2>
            <ul>
              <For each={state.versions} fallback={<li class="cms-empty">Not published yet.</li>}>
                {(version) => (
                  <li>
                    Version {version.version}, {new Date(version.createdAt).toLocaleString()}{" "}
                    <button type="button" aria-label={`View version ${version.version}`} onClick={() => void view(version.version)}>
                      View
                    </button>{" "}
                    <button
                      type="button"
                      aria-label={`Restore version ${version.version}`}
                      onClick={() => void run(props.api.restoreVersion(props.id!, version.version), `Version ${version.version} restored as a draft`)}
                    >
                      Restore
                    </button>
                  </li>
                )}
              </For>
            </ul>
            <Show when={state.viewing}>
              {(viewing) => (
                <dl class="cms-version" aria-label={`Version ${viewing().version}`}>
                  <For each={Object.entries(viewing().data)}>
                    {([name, value]) => (
                      <>
                        <dt>{name}</dt>
                        <dd>{typeof value === "object" ? JSON.stringify(value) : String(value)}</dd>
                      </>
                    )}
                  </For>
                </dl>
              )}
            </Show>
          </section>
        </Show>
      </Show>
    </div>
  );
}
