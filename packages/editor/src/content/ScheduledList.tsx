import { Button, EmptyState, Skeleton, fullText, useToast } from "@cms/ui";
import { CalendarClock } from "@cms/ui/icons";
import { For, Loading, Show, createMemo, createSignal } from "solid-js";
import { FRAGMENT_TYPE } from "@cms/core";
import type { ScheduledChange } from "../api";
import { PageHeader } from "../shell/AppShell";
import { useEnv } from "../shell/env";
import { ScheduleDialog, removeSchedule, showWhen } from "./ScheduleDialog";
import { typeLabel } from "../shell/labels";

/** Everything scheduled to be published or unpublished, soonest first, each to move, do now, remove, or retry (SCHED-1). */
export function ScheduledList() {
  const env = useEnv();
  const toast = useToast();
  const [version, setVersion] = createSignal(0);
  const [editing, setEditing] = createSignal<ScheduledChange | null>(null);
  const [busy, setBusy] = createSignal<string | null>(null);
  const items = createMemo(() => (version(), env.api.listScheduled()));
  const reload = () => setVersion((count) => count + 1);
  const editUrl = (entry: string, type: string, page: boolean) =>
    page ? `${env.basePath}/pages/${encodeURIComponent(entry)}` : type === FRAGMENT_TYPE ? `${env.basePath}/fragments/${encodeURIComponent(entry)}` : `${env.basePath}/content/${type}/${encodeURIComponent(entry)}`;
  /** Publishes or unpublishes now, or tries a failed change again: the change leaves the list once it is done. */
  const runNow = async (item: ScheduledChange) => {
    setBusy(item.id);
    const result = await env.api.runScheduledNow(item.id);
    setBusy(null);
    const done = item.action === "publish" ? "Published" : "Unpublished";
    if (result.ok) toast?.show({ title: `${done} “${item.label}”`, tone: "success" });
    else toast?.show({ title: `Couldn't ${item.action === "publish" ? "publish" : "unpublish"} “${item.label}”`, description: result.issues.map((issue) => issue.message).join("; "), tone: "danger" });
    reload();
  };
  return (
    <div class="cms-page" data-list="">
      <PageHeader title="Scheduled" />
      <p class="cms-muted">Everything set to publish or unpublish later. These run on their own, even if no one is signed in. A scheduled publish uses the draft as it stands at that time.</p>
      <div class="cms-table-wrap">
        <Loading fallback={<Skeleton lines={4} />}>
          <table class="cms-table" data-fit="">
            <thead>
              <tr>
                <th scope="col" data-fit="">
                  When
                </th>
                <th scope="col" data-fit="">
                  Change
                </th>
                <th scope="col" data-fill="">
                  Entry
                </th>
                <th scope="col" data-fit="">
                  <span class="cms-sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              <For
                each={items()}
                fallback={
                  <tr>
                    <td colspan={4}>
                      <EmptyState icon={CalendarClock} title="Nothing scheduled" description="To schedule a publish or unpublish, open a page or entry and choose Schedule." />
                    </td>
                  </tr>
                }
              >
                {(item) => (
                  <tr>
                    <td data-fit="">
                      <time datetime={item.at}>{showWhen(item.at)}</time>
                    </td>
                    <td data-fit="">
                      <span class="cms-truncate" ref={fullText()}>
                        {item.action === "publish" ? "Publish" : "Unpublish"}
                        <Show when={item.error}>{(error) => <span class="cms-schedule-error"> (failed: {error()})</span>}</Show>
                      </span>
                    </td>
                    <td data-fill="">
                      <span class="cms-truncate" ref={fullText()}>
                        <a class="cms-table-primary" {...env.router.link(editUrl(item.entry, item.type, item.page))}>
                          {item.label}
                        </a>{" "}
                        <span class="cms-muted">{typeLabel(env.config, item.type)}</span>
                      </span>
                    </td>
                    <td data-fit="">
                      <span class="cms-row-actions">
                        <Button size="sm" variant="ghost" onClick={() => setEditing(item)}>
                          Reschedule
                        </Button>
                        <Button size="sm" variant="ghost" loading={busy() === item.id} onClick={() => void runNow(item)}>
                          {item.error ? "Retry" : item.action === "publish" ? "Publish now" : "Unpublish now"}
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => void removeSchedule(env.api, toast, item, reload)}>
                          Remove schedule
                        </Button>
                      </span>
                    </td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        </Loading>
      </div>
      <ScheduleDialog open={editing() !== null} entry={editing()?.entry ?? ""} title={editing()?.label ?? ""} editing={editing()} onClose={() => setEditing(null)} onChanged={reload} />
    </div>
  );
}
