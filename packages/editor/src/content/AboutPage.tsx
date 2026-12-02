import { FRAGMENT_TYPE, regionOfFragment } from "@cms/core";
import { Button, EmptyState, Icon, Skeleton, useToast } from "@cms/ui";
import { Copy, SquarePen, Trash2 } from "@cms/ui/icons";
import { Loading, Show, createSignal, onSettled } from "solid-js";
import type { LoadedEntry, ScheduledChange, VersionSide } from "../api";
import { DiffView } from "../diff/lazy";
import { PageRedirects } from "../page-editor/PageRedirects";
import { PageHead, PageHeader } from "../shell/AppShell";
import { useEnv } from "../shell/env";
import { typeLabel } from "../shell/labels";
import { UnpublishDialog } from "./ConfirmDialog";
import { HistoryTable } from "./HistoryTable";
import { DeletePageDialog, DuplicateDialog, onceFields } from "./PageDialogs";
import { ScheduleDialog } from "./ScheduleDialog";
import { EntryStatus } from "./Status";
import { WhereUsed } from "./UsageList";
import { lastListShown, listHref } from "./view";

const when = (iso: string) => new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso));

/**
 * ABOUT-1 to ABOUT-4: what there is to know about a page or a fragment, which are edited on the canvas. None of its
 * fields is edited here: its history, what references it, the addresses that lead to it, and the actions on the whole.
 */
export function AboutPage(props: { type: string; id: string }) {
  const env = useEnv();
  const toast = useToast();
  const [entry, setEntry] = createSignal<LoadedEntry | null | undefined>(undefined);
  const [schedules, setSchedules] = createSignal<ScheduledChange[]>([]);
  const [diffing, setDiffing] = createSignal<{ from?: VersionSide; to?: VersionSide } | null>(null);
  const [scheduling, setScheduling] = createSignal(false);
  const [unpublishing, setUnpublishing] = createSignal(false);
  const [deleting, setDeleting] = createSignal(false);
  const fragment = () => props.type === FRAGMENT_TYPE;
  const noun = () => (fragment() ? "fragment" : "page");
  const region = () => regionOfFragment(env.config, props.id);
  const title = () => {
    const data = entry()?.data ?? {};
    return String(data.title ?? data.name ?? "") || "Untitled";
  };
  // Back to the list the person came from (URL-4): every page's, or the type's.
  const back = () => (!fragment() && lastListShown() === "" ? { label: "All pages", to: listHref(env.basePath) } : { label: typeLabel(env.config, props.type), to: listHref(env.basePath, props.type) });
  const editHref = () => `${env.basePath}/${fragment() ? "fragments" : "pages"}/${encodeURIComponent(props.id)}`;

  async function load(): Promise<void> {
    const [loaded, scheduled] = await Promise.all([env.api.loadEntry(props.id), env.api.listScheduled(props.id)]);
    setEntry(loaded);
    setSchedules(scheduled);
  }
  onSettled(() => void load());

  const restore = async (version: number) => {
    const result = await env.api.restoreVersion(props.id, version);
    if (!result.ok) return void toast?.show({ title: "Couldn't restore that version", description: result.issues.map((issue) => issue.message).join("; "), tone: "danger" });
    await load();
    const replaced = result.replaced;
    toast?.show({
      title: `Version ${version} is now the draft`,
      tone: "success",
      description: replaced === undefined ? "Review it in the editor, then publish it." : `The previous draft was saved as version ${replaced}.`,
      ...(replaced === undefined ? {} : { action: { label: "Undo", name: "Undo the restore", onSelect: () => void env.api.restoreVersion(props.id, replaced).then(() => load()) } }),
    });
  };
  const unpublish = async () => {
    setUnpublishing(false);
    const result = await env.api.unpublishEntry(props.id);
    if (!result.ok) return void toast?.show({ title: `Couldn't unpublish this ${noun()}`, description: result.issues.map((issue) => issue.message).join("; "), tone: "danger" });
    toast?.show({ title: "Unpublished", description: `Visitors no longer see this ${noun()}.`, tone: "success" });
    await load();
  };
  const [asking, setAsking] = createSignal(false);
  const opened = (id: string) => env.router.navigate(`${env.basePath}/${fragment() ? "fragments" : "pages"}/${encodeURIComponent(id)}`);
  const duplicate = async () => {
    if (Object.keys(onceFields(env.config.types.get(props.type)?.fields)).length > 0) return setAsking(true);
    const made = await env.api.duplicateEntry(props.id);
    if (made.ok) opened(made.id);
    else toast?.show({ title: `Couldn't duplicate this ${noun()}`, description: made.issues.map((issue) => issue.message).join("; "), tone: "danger" });
  };

  return (
    <div class="cms-page cms-about">
      <Show
        when={entry() !== undefined}
        fallback={<Skeleton lines={6} />}
      >
        <Show
          when={entry()}
          fallback={
            <EmptyState title={`This ${noun()} doesn't exist.`} description="It may have been deleted.">
              <a class="cms-button" data-variant="secondary" {...env.router.link(back().to)}>
                Back to {back().label.toLowerCase()}
              </a>
            </EmptyState>
          }
        >
          {(loaded) => (
            <>
              <PageHead>
                <PageHeader title={title()} description={fragment() ? "About this fragment" : "About this page"} back={back()}>
                  <a class="cms-button" data-variant="primary" {...env.router.link(editHref())}>
                    <Icon icon={SquarePen} />
                    {fragment() ? "Edit fragment" : "Edit page"}
                  </a>
                </PageHeader>
              </PageHead>
              <section class="cms-card" aria-labelledby="cms-about-facts">
                <h2 class="cms-h3 cms-sr-only" id="cms-about-facts">
                  Details
                </h2>
                <dl class="cms-facts">
                  <dt>Title</dt>
                  <dd>{title()}</dd>
                  <Show when={!fragment() && typeof loaded().data.path === "string"}>
                    <dt>Address</dt>
                    <dd class="cms-mono">{String(loaded().data.path)}</dd>
                  </Show>
                  <dt>Type</dt>
                  <dd>{typeLabel(env.config, props.type)}</dd>
                  <dt>Status</dt>
                  <dd>
                    <EntryStatus published={loaded().published} draft={loaded().draft} scheduled={schedules()[0]} onSchedule={() => setScheduling(true)} onChanges={() => setDiffing({})} note />
                  </dd>
                  <Show when={loaded().updatedAt}>
                    {(at) => (
                      <>
                        <dt>Last changed</dt>
                        <dd>
                          <time datetime={at()}>{when(at())}</time>
                        </dd>
                      </>
                    )}
                  </Show>
                </dl>
                <div class="cms-about-actions">
                  <Button variant="ghost" disabled={!loaded().published} onClick={() => setUnpublishing(true)}>
                    Unpublish…
                  </Button>
                  <Show when={!region()}>
                    <Button variant="ghost" icon={Copy} onClick={() => void duplicate()}>
                      {fragment() ? "Duplicate fragment" : "Duplicate page"}
                    </Button>
                    <Button variant="ghost" icon={Trash2} onClick={() => setDeleting(true)}>
                      {fragment() ? "Delete fragment…" : "Delete page…"}
                    </Button>
                  </Show>
                </div>
              </section>
              <section class="cms-card" aria-labelledby="cms-about-history">
                <h2 class="cms-h3" id="cms-about-history">
                  History
                </h2>
                <HistoryTable entry={loaded()} onChanges={(from, to) => setDiffing({ from, to })} onRestore={(version) => void restore(version)} />
              </section>
              <section class="cms-card" aria-labelledby="cms-where-used">
                <h2 class="cms-h3" id="cms-where-used">
                  Referenced by
                </h2>
                <WhereUsed id={props.id} usage={loaded().usage} empty={`Nothing references this ${noun()}.`} />
              </section>
              <Show when={!fragment()}>
                <section class="cms-card">
                  <PageRedirects page={props.id} label={title()} />
                </section>
              </Show>
              <Show when={diffing()}>
                {(asked) => (
                  <Loading>
                    <DiffView id={props.id} from={asked().from} to={asked().to} onClose={() => setDiffing(null)} />
                  </Loading>
                )}
              </Show>
              <ScheduleDialog open={scheduling()} entry={props.id} title={title()} onClose={() => setScheduling(false)} onChanged={() => void load()} />
              <UnpublishDialog open={unpublishing()} entry={props.id} noun={noun()} title={`Unpublish “${title()}”?`} onConfirm={() => void unpublish()} onClose={() => setUnpublishing(false)}>
                <p>Visitors will stop seeing this {noun()} right away. It isn't deleted. It stays here as a draft, and its history is retained.</p>
              </UnpublishDialog>
              <DeletePageDialog page={deleting() ? { id: props.id, title: title() } : null} noun={noun()} onClose={() => setDeleting(false)} onDeleted={() => env.router.navigate(back().to, { force: true })} />
              <DuplicateDialog page={asking() ? { id: props.id, type: props.type, title: title() } : null} noun={noun()} onClose={() => setAsking(false)} onMade={opened} />
            </>
          )}
        </Show>
      </Show>
    </div>
  );
}

