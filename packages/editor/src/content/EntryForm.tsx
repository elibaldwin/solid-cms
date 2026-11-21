import { FRAGMENT_TYPE, applyOp, initialValues, regionOfFragment, validateEntry, type Issue, type PropPath } from "@cms/core";
import { Button, Callout, Dialog, EmptyState, Icon, Skeleton, useToast } from "@cms/ui";
import { History, SquarePen, Trash2 } from "@cms/ui/icons";
import { For, Show, createMemo, createSignal, createStore, deep, onSettled, snapshot } from "solid-js";
import type { LoadedEntry } from "../api";
import { createDraft, type DraftFields } from "./draft";
import { PageHeader } from "../shell/AppShell";
import { useEnv } from "../shell/env";
import { describeIssue, fieldLabel, typeLabel } from "../shell/labels";
import type { FieldContext } from "../fields/FieldInput";
import { PropsPanel } from "../page-editor/PropsPanel";
import { ScheduleDialog } from "./ScheduleDialog";
import { UsageList } from "./UsageList";
import { focusField } from "../fields/focus";

interface State extends DraftFields {
  status: "loading" | "ready" | "missing";
  data: Record<string, unknown>;
  usages: LoadedEntry["usages"];
  versions: LoadedEntry["versions"];
  /** What the last action that went through did, or why one that isn't a save was refused. */
  note: string;
  viewing: { version: number; data: Record<string, unknown> } | null;
}

/** A form for one entry of a structured type, generated from the type's fields. With no id, it creates a new entry. */
export function EntryForm(props: { type: string; id: string | null }) {
  const env = useEnv();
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
    save: "clean",
    conflict: false,
  });
  /** The form as it is now, read through a draft: a plain read can miss a write still staged (SOLID-NOTES, M22). */
  const current = (): Record<string, unknown> => {
    let data: Record<string, unknown> = {};
    setState((draft) => {
      data = JSON.parse(JSON.stringify(draft.data)) as Record<string, unknown>;
    });
    return data;
  };
  // The same lifecycle as the page editor's, without autosave: each write in turn, with the revision the last came back with.
  const drafts = createDraft({
    api: () => env.api,
    id: () => props.id!,
    read: current,
    update: (fields) =>
      setState((draft) => {
        Object.assign(draft, fields);
      }),
  });
  const [scheduling, setScheduling] = createSignal(false);
  const [history, setHistory] = createSignal(false);
  const toast = useToast();
  const listUrl = () => `${env.basePath}/content/${props.type}`;
  const label = () => typeLabel(env.config, props.type);
  // Block trees are edited in the visual editor, not in a form.
  // So are a fragment's parameters, which are chosen on its blocks.
  const fields = () =>
    Object.fromEntries(Object.entries(env.config.types.get(props.type)?.fields ?? {}).filter(([name, field]) => field.kind !== "blocks" && !(props.type === FRAGMENT_TYPE && name === "params")));

  async function load(): Promise<void> {
    if (!props.id) {
      const data = initialValues(fields());
      setState((draft) => {
        draft.data = data;
        draft.status = "ready";
      });
      return;
    }
    const entry = await env.api.loadEntry(props.id);
    if (entry) drafts.loaded(entry.revision, { published: entry.published, draft: entry.draft });
    setState((draft) => {
      if (!entry) return void (draft.status = "missing");
      draft.data = entry.data;
      draft.usages = entry.usages;
      draft.versions = entry.versions;
      draft.viewing = null;
      draft.status = "ready";
    });
  }
  onSettled(() => void load());
  // SAFE-5: leaving saves the changes first, and stays, saying why, if they can't be saved.
  const leaveGuard = async () => {
    if (!drafts.unsaved()) return true;
    await drafts.settle();
    if (!drafts.unsaved()) return true;
    toast?.show({ title: "Not left: this entry has unsaved changes", description: drafts.conflicted() ? "Someone else saved this entry. Reload it, or copy your changes, first." : "Fix the problems listed on the form first.", tone: "warning" });
    return false;
  };
  onSettled(() => {
    const unguard = env.router.beforeLeave(leaveGuard);
    const onUnload = (event: BeforeUnloadEvent) => {
      if (!drafts.unsaved()) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onUnload);
    return () => {
      unguard();
      window.removeEventListener("beforeunload", onUnload);
    };
  });

  // A new entry's fields are blank to start with, not wrong: each says what it lacks once it has been changed,
  // or once creating the entry has been tried.
  const [touched, setTouched] = createSignal<ReadonlySet<string>>(new Set());
  const [attempted, setAttempted] = createSignal(false);
  const change = (path: PropPath, value: unknown) => {
    if (!touched().has(String(path[0]))) setTouched(new Set([...touched(), String(path[0])]));
    setState((draft) => {
      applyOp({ fields: draft.data, blocks: [] }, { type: "setField", path, value });
      draft.note = "";
    });
    if (props.id) drafts.edited();
  };
  // The same validators the server runs, on what is in the form now.
  const problems = createMemo(() => {
    const found = validateEntry(env.config, props.type, snapshot(deep(state.data)) as Record<string, unknown>);
    const shown = props.id || attempted() ? found : found.filter((issue) => touched().has(issue.path.split(/[./]/)[0]!));
    return [...shown, ...state.issues];
  });
  // One object for the life of the form. An object made anew on every edit would look like a new config and API to
  // every picker in the form, and each would ask the server again for what it already has.
  const context: FieldContext = {
    config: env.config,
    api: env.api,
    get issues() {
      return problems();
    },
  };

  /** Waits for a write, shows its outcome, and on success reloads what the server now has, unless there are newer edits. */
  async function run(action: Promise<boolean>, done: string, reload: "always" | "unless-edited" = "unless-edited"): Promise<boolean> {
    const ok = await action;
    setState((draft) => {
      draft.note = ok ? done : "";
    });
    if (ok) {
      toast?.show({ title: done, tone: "success" });
      if (reload === "always" || !drafts.unsaved()) {
        await load();
        setState((draft) => {
          draft.note = done;
        });
      }
    }
    return ok;
  }

  const save = async () => {
    if (props.id) return run(drafts.save(), "Draft saved");
    setAttempted(true);
    const created = await env.api.createEntry(props.type, current());
    if (created.ok) env.router.navigate(`${listUrl()}/${encodeURIComponent(created.id)}`);
    else setState((draft) => void ((draft.issues = created.issues), (draft.note = "Not done")));
    return created.ok;
  };
  const restore = async (version: number) => {
    const id = props.id!;
    if (await run(drafts.perform(() => env.api.restoreVersion(id, version)), `Version ${version} restored as a draft`, "always")) setHistory(false);
  };
  const remove = async () => {
    const result = await env.api.deleteEntry(props.id!);
    if (result.ok) env.router.navigate(listUrl(), { force: true });
    else setState((draft) => void ((draft.issues = result.issues), (draft.note = "Not deleted")));
  };
  const view = async (version: number) => {
    const data = await env.api.loadVersion(props.id!, version);
    setState((draft) => {
      draft.viewing = data ? { version, data } : null;
    });
  };
  const saveNote: Partial<Record<DraftFields["save"], string>> = { dirty: "Unsaved changes", saving: "Saving…", failed: "Not done" };
  const status = () =>
    state.conflict ? "Changed elsewhere" : (saveNote[state.save] ?? (state.note || (props.id ? (state.published ? (state.draft ? "Published, with draft changes" : "Published") : "Draft") : "")));
  const said = (issue: Issue) => {
    const where = describeIssue(env.config, props.type, issue, () => "").where;
    return `${where ? `${where}: ` : ""}${issue.message}`;
  };

  return (
    <div class="cms-page cms-form">
      <Show
        when={state.status === "ready"}
        fallback={
          <Show when={state.status === "missing"} fallback={<Skeleton lines={6} />}>
            <EmptyState title="This entry doesn't exist." description="It may have been deleted.">
              <a class="cms-button" data-variant="secondary" {...env.router.link(listUrl())}>
                Back to {label().toLowerCase()}
              </a>
            </EmptyState>
          </Show>
        }
      >
        <PageHeader title={props.id ? `Edit ${label().toLowerCase()}` : `New ${label().toLowerCase()}`} back={{ label: label(), to: listUrl() }} />
        <div class="cms-form-actions">
          <span role="status" class="cms-form-status">
            {status()}
          </span>
          <Show when={props.id && props.type === FRAGMENT_TYPE}>
            <a class="cms-button" data-variant="secondary" {...env.router.link(`${env.basePath}/fragments/${encodeURIComponent(props.id ?? "")}`)}>
              <Icon icon={SquarePen} />
              Edit on the canvas
            </a>
          </Show>
          <Show when={props.id}>
            <Button variant="ghost" icon={History} onClick={() => setHistory(true)}>
              History
            </Button>
            {/* A layout region's fragment is the layout's: it can be emptied, never deleted (LAYOUT-1). */}
            <Show when={!regionOfFragment(env.config, props.id ?? "")}>
              <Button variant="ghost" icon={Trash2} onClick={() => void remove()}>
                Delete
              </Button>
            </Show>
            <Button variant="ghost" disabled={!state.published || !state.draft} onClick={() => void run(drafts.discard(), "Draft discarded", "always")}>
              Discard draft
            </Button>
            <Button variant="ghost" disabled={!state.published} onClick={() => void run(drafts.unpublish(), "Unpublished")}>
              Unpublish
            </Button>
          </Show>
          <Button variant={props.id ? "secondary" : "primary"} onClick={() => void save()}>
            {props.id ? "Save draft" : "Create"}
          </Button>
          <Show when={props.id}>
            <Button variant="ghost" onClick={() => void run(drafts.save(), "Draft saved").then((ok) => ok && setScheduling(true))}>
              Schedule…
            </Button>
            <ScheduleDialog open={scheduling()} entry={props.id!} title={String(state.data.title ?? state.data.name ?? props.id)} onClose={() => setScheduling(false)} />
            <Button variant="primary" onClick={() => void run(drafts.publish(), "Published")}>
              Publish
            </Button>
          </Show>
        </div>
        <Show when={state.conflict}>
          <Callout tone="warning" title="Someone else saved this" role="alert">
            <p>It was saved somewhere else after you opened it, so your changes here can't be saved over it. Reload to see the latest version; your unsaved changes here are lost.</p>
            <Button variant="secondary" onClick={() => void load()}>
              Reload
            </Button>
          </Callout>
        </Show>
        <Show when={state.issues.length > 0}>
          <Callout tone="danger" title="That didn't go through" role="alert">
            <ul class="cms-issues" aria-label="Problems">
              <For each={state.issues}>
                {(issue) => (
                  <li>
                    <button type="button" class="cms-issue-link" onClick={() => focusField(issue.path)}>
                      {said(issue)}
                    </button>
                  </li>
                )}
              </For>
            </ul>
          </Callout>
        </Show>

        <div class="cms-card cms-form-fields">
          <PropsPanel context={context} fields={fields()} values={state.data} onChange={change} />
        </div>

        <Show when={props.id}>
          <section class="cms-card" aria-labelledby="cms-where-used">
            <h2 class="cms-h3" id="cms-where-used">
              Where used
            </h2>
            <UsageList usages={state.usages} empty="Nothing references this entry." />
          </section>
          <Dialog open={history()} onClose={() => setHistory(false)} title="Version history" description="Every published version, newest last. Restoring one makes it the draft, to check before publishing." class="cms-drawer">
            <ul class="cms-rows">
              <For each={state.versions} fallback={<li class="cms-muted">Not published yet.</li>}>
                {(version) => (
                  <li>
                    <Icon icon={History} class="cms-muted" />
                    <span class="cms-rows-grow">
                      Version {version.version}
                      <span class="cms-muted"> · {new Date(version.createdAt).toLocaleString()}</span>
                    </span>
                    <Button size="sm" variant="ghost" aria-label={`View version ${version.version}`} onClick={() => void view(version.version)}>
                      View
                    </Button>
                    <Button
                      size="sm"
                      aria-label={`Restore version ${version.version}`}
                      onClick={() => void restore(version.version)}
                    >
                      Restore
                    </Button>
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
                        <dt>{fieldLabel(name, fields()[name])}</dt>
                        <dd>{typeof value === "object" ? JSON.stringify(value) : String(value)}</dd>
                      </>
                    )}
                  </For>
                </dl>
              )}
            </Show>
          </Dialog>
        </Show>
      </Show>
    </div>
  );
}
