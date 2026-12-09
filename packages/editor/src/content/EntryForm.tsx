import { FRAGMENT_TYPE, applyOp, initialValues, regionOfFragment, validateEntry, type Issue, type PropPath } from "@cms/core";
import { Button, Callout, EmptyState, Skeleton, useToast, type ToastInput } from "@cms/ui";
import { FileDiff, Trash2 } from "@cms/ui/icons";
import { For, Loading, Show, createMemo, createSignal, createStore, onSettled } from "solid-js";
import { followedFields } from "../fields/followed";
import type { LoadedEntry, ScheduledChange, VersionSide } from "../api";
import { DiffView } from "../diff/lazy";
import { DiscardDialog, UnpublishDialog } from "./ConfirmDialog";
import { LeaveWarning } from "./LeaveWarning";
import { DeletePageDialog } from "./PageDialogs";
import { EntryStatus, saveLabel } from "./Status";
import { canReview, createDraft, hasChanges, type DraftFields } from "./draft";
import { HistoryTable } from "./HistoryTable";
import { PublishDialog } from "./PublishDialog";
import { PageHead, PageHeader } from "../shell/AppShell";
import { useEnv } from "../shell/env";
import { describeIssue, fieldProblem, typeLabel } from "../shell/labels";
import type { FieldContext } from "../fields/FieldInput";
import { PropsPanel } from "../page-editor/PropsPanel";
import { ScheduleDialog } from "./ScheduleDialog";
import { WhereUsed } from "./UsageList";
import { focusField } from "../fields/focus";
import { listHref } from "./view";

interface State extends DraftFields {
  status: "loading" | "ready" | "missing";
  data: Record<string, unknown>;
  usage: LoadedEntry["usage"];
  versions: LoadedEntry["versions"];
  imported: LoadedEntry["imported"] | null;
  /** What is scheduled for it, soonest first (SCHED-2). */
  schedules: ScheduledChange[];
}

/** A form for one entry of a structured type, generated from the type's fields. With no id, it creates a new entry. */
export function EntryForm(props: { type: string; id: string | null }) {
  const env = useEnv();
  const [state, setState] = createStore<State>({
    status: "loading",
    data: {},
    published: false,
    draft: false,
    usage: { total: 0, byType: [], usages: [] },
    versions: [],
    imported: null,
    schedules: [],
    issues: [],
    save: "clean",
    conflict: false,
    publishedAt: null,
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
  // What a draft changes, or what one version changed from the one before it (DIFF-1, DIFF-5, DIFF-7).
  const [diffing, setDiffing] = createSignal<{ from?: VersionSide; to?: VersionSide; review?: boolean } | null>(null);
  const [publishing, setPublishing] = createSignal(false);
  const [deleting, setDeleting] = createSignal(false);
  const [discarding, setDiscarding] = createSignal(false);
  const [unpublishing, setUnpublishing] = createSignal(false);
  const toast = useToast();
  // Back to the list as it was left: its filter, search, sort and page (URL-4).
  const listUrl = () => listHref(env.basePath, props.type);
  const entryTitle = () => String(state.data.title ?? state.data.name ?? state.data.headline ?? "Untitled");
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
    if (entry) drafts.loaded(entry.revision, { published: entry.published, draft: entry.draft, publishedAt: entry.publishedAt });
    if (entry) void refreshSchedules();
    setState((draft) => {
      if (!entry) return void (draft.status = "missing");
      draft.data = entry.data;
      draft.usage = entry.usage;
      draft.versions = entry.versions;
      draft.imported = entry.imported ?? null;
      draft.status = "ready";
    });
  }
  async function refreshSchedules(): Promise<void> {
    if (!props.id) return;
    const schedules = await env.api.listScheduled(props.id);
    setState((draft) => {
      draft.schedules = schedules;
    });
  }
  onSettled(() => void load());
  // SAFE-5: leaving saves the changes first, and stays, saying why, if they can't be saved.
  const leaveGuard = async () => {
    if (!drafts.unsaved()) return true;
    await drafts.settle();
    if (!drafts.unsaved()) return true;
    toast?.show({ title: "You have unsaved changes", description: drafts.conflicted() ? "Someone else saved this entry while you were editing. Copy anything you want to keep, then reload." : "Fix the problems shown on the form before leaving.", tone: "warning" });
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
    });
    if (props.id) drafts.edited();
  };
  // The same validators the server runs, on what is in the form now.
  const problems = createMemo(() => {
    const found = validateEntry(env.config, props.type, followedFields(state.data as Record<string, unknown>, env.config.types.get(props.type)?.fields ?? {}));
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
    values: () => state.data,
  };

  /** Waits for a write, shows its outcome, and on success reloads what the server now has, unless there are newer edits. */
  async function run(action: Promise<boolean>, done: string | ToastInput, reload: "always" | "unless-edited" = "unless-edited"): Promise<boolean> {
    const ok = await action;
    if (ok) {
      toast?.show(typeof done === "string" ? { title: done, tone: "success" } : done);
      if (reload === "always" || !drafts.unsaved()) await load();
    }
    return ok;
  }

  const save = async () => {
    if (props.id) return run(drafts.save(), "Draft saved");
    setAttempted(true);
    const created = await env.api.createEntry(props.type, current());
    if (created.ok) env.router.navigate(`${env.basePath}/content/${props.type}/${encodeURIComponent(created.id)}`, { force: true });
    else setState((draft) => void (draft.issues = created.issues));
    return created.ok;
  };
  /** UNDO-3: the draft it replaces is kept as a version, and the toast's Undo restores that one. */
  const restore = async (version: number) => {
    const id = props.id!;
    const kept: { replaced?: number } = {};
    const ok = await drafts.perform(async () => {
      const result = await env.api.restoreVersion(id, version);
      if (result.replaced !== undefined) kept.replaced = result.replaced;
      return result;
    });
    if (!ok) return;
    await load();
    const replaced = kept.replaced;
    toast?.show({
      title: `Version ${version} is now the draft`,
      tone: "success",
      ...(replaced === undefined ? {} : { description: `The previous draft was saved as version ${replaced}.`, action: { label: "Undo", name: "Undo the restore", onSelect: () => void run(drafts.perform(() => env.api.restoreVersion(id, replaced)), "Draft restored", "always") } }),
    });
  };
  /** UNDO-1, UNDO-2: asked first; then a toast whose Undo brings the draft back, and the schedule that went with it. */
  const discard = async () => {
    setDiscarding(false);
    const id = props.id!;
    const { ok, discarded } = await drafts.discard();
    if (!ok) return;
    await load();
    if (!discarded) return;
    toast?.show({
      title: "Draft discarded",
      description: `Reverted to the last published version.${discarded.schedules.length > 0 ? " Its scheduled publish was cancelled." : ""}`,
      duration: 10_000,
      action: { label: "Undo", name: "Undo the discard", onSelect: () => void run(drafts.perform(() => env.api.undoDiscard(id, discarded)), "Draft restored", "always") },
    });
  };
  const unpublish = async () => {
    setUnpublishing(false);
    await run(drafts.unpublish(), "Unpublished");
  };
  const said = (issue: Issue) => {
    const where = describeIssue(env.config, props.type, issue, () => "").where;
    return fieldProblem(where, issue.message);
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
        <PageHead>
          <PageHeader title={props.id ? `Edit ${label().toLowerCase()}` : `New ${label().toLowerCase()}`} back={{ label: label(), to: listUrl() }} />
          <div class="cms-form-actions">
            <Show when={props.id}>
              <EntryStatus published={state.published} draft={state.draft} scheduled={state.schedules[0]} onSchedule={() => setScheduling(true)} onChanges={() => void drafts.settle().then(() => setDiffing({}))} note />
            </Show>
            <span role="status" class="cms-form-status" data-state={state.conflict ? "conflict" : state.save}>
              {props.id ? saveLabel(state.save, state.conflict) : ""}
            </span>
            <div class="cms-form-buttons">
              <Show when={props.id}>
                {/* A layout region's fragment is the layout's: it can be emptied, never deleted (LAYOUT-1). */}
                <Show when={!regionOfFragment(env.config, props.id ?? "")}>
                  <Button variant="ghost" icon={Trash2} onClick={() => setDeleting(true)}>
                    Delete
                  </Button>
                </Show>
                <Button variant="ghost" disabled={!state.published || !state.draft} onClick={() => void drafts.settle().then(() => setDiscarding(true))}>
                  Discard draft
                </Button>
                <Button variant="ghost" disabled={!state.published} onClick={() => setUnpublishing(true)}>
                  Unpublish
                </Button>
              </Show>
              <Button variant={props.id ? "secondary" : "primary"} onClick={() => void save()}>
                {props.id ? "Save draft" : "Create"}
              </Button>
              <Show when={!props.id}>
                <LeaveWarning unsaved={() => touched().size > 0}>Nothing is made until you press Create, so leaving discards what you typed.</LeaveWarning>
              </Show>
              <Show when={props.id}>
                <ScheduleDialog open={scheduling()} entry={props.id!} title={entryTitle()} onClose={() => setScheduling(false)} onChanged={() => void refreshSchedules()} />
                <DiscardDialog open={discarding()} entry={props.id!} noun={label().toLowerCase()} publishedAt={state.publishedAt} onConfirm={() => void discard()} onClose={() => setDiscarding(false)} />
                <UnpublishDialog open={unpublishing()} entry={props.id!} noun={label().toLowerCase()} title={`Unpublish “${entryTitle()}”?`} onConfirm={() => void unpublish()} onClose={() => setUnpublishing(false)}>
                  <p>Visitors will stop seeing it right away. It isn't deleted. It stays here as a draft, and its history is retained.</p>
                </UnpublishDialog>
                <PublishDialog
                  open={publishing()}
                  entry={props.id!}
                  title={entryTitle()}
                  noun={label().toLowerCase()}
                  published={state.published}
                  path={typeof state.data.path === "string" ? state.data.path : undefined}
                  onConfirm={() => {
                    setPublishing(false);
                    void run(drafts.publish(), "Published");
                  }}
                  onReview={() => {
                    setPublishing(false);
                    setDiffing({ review: true });
                  }}
                  onClose={() => setPublishing(false)}
                />
                <DeletePageDialog page={deleting() ? { id: props.id!, title: entryTitle() } : null} noun={label().toLowerCase()} onClose={() => setDeleting(false)} onDeleted={() => env.router.navigate(listUrl(), { force: true })} />
                {/* The main action keeps the one before it on its row (FILL-2). */}
                <span class="cms-form-main">
                  <Button variant="ghost" onClick={() => void run(drafts.save(), "Draft saved").then((ok) => ok && setScheduling(true))}>
                    Schedule…
                  </Button>
                  <Show when={canReview(state)}>
                    <Button variant="secondary" icon={FileDiff} onClick={() => void drafts.settle().then(() => setDiffing({}))}>
                      Review changes
                    </Button>
                  </Show>
                  <Button variant="primary" disabled={!hasChanges(state)} onClick={() => void drafts.settle().then(() => setPublishing(true))}>
                    Publish
                  </Button>
                </span>
              </Show>
            </div>
          </div>
        </PageHead>
        <Show when={state.conflict}>
          <Callout tone="warning" title="Someone else saved this while you were editing" role="alert">
            <p>Your changes can't be saved on top of theirs. Reloading shows their version and discards your unsaved changes, so copy anything you want to keep first.</p>
            <Button variant="secondary" onClick={() => void load()}>
              Reload
            </Button>
          </Callout>
        </Show>
        <Show when={state.issues.length > 0}>
          <Callout tone="danger" title="Failed to save your changes" role="alert">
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
          <PropsPanel context={context} fields={fields()} values={state.data} onChange={change} entry={props.id === null ? "new" : "made"} />
        </div>

        <Show when={props.id}>
          <section class="cms-card" aria-labelledby="cms-where-used">
            <h2 class="cms-h3" id="cms-where-used">
              Referenced by
            </h2>
            <WhereUsed id={props.id!} usage={state.usage} empty="Nothing references this entry." />
          </section>
          <Show when={diffing()}>
            {(asked) => (
              <Loading>
                <DiffView
                  id={props.id!}
                  from={asked().from}
                  to={asked().to}
                  onClose={() => setDiffing(null)}
                  onPublish={
                    asked().review
                      ? () => {
                          setDiffing(null);
                          void run(drafts.publish(), "Published");
                        }
                      : undefined
                  }
                />
              </Loading>
            )}
          </Show>
          <section class="cms-card" aria-labelledby="cms-history">
            <h2 class="cms-h3" id="cms-history">
              History
            </h2>
            <HistoryTable entry={state} onChanges={(from, to) => setDiffing({ from, to })} onRestore={(version) => void restore(version)} />
          </section>
        </Show>
      </Show>
    </div>
  );
}
