import { Button, DataTable, EmptyState, Pager, Skeleton, fullText, useToast, type TableColumn } from "@cms/ui";
import { CalendarClock } from "@cms/ui/icons";
import { Loading, Show, createMemo, createSignal } from "solid-js";
import { FRAGMENT_TYPE } from "@cms/core";
import type { ScheduledChange } from "../api";
import { PageHeader } from "../shell/AppShell";
import { useEnv } from "../shell/env";
import { ScheduleDialog, removeSchedule, showWhen } from "./ScheduleDialog";
import { typeLabel } from "../shell/labels";
import { useListAddress } from "./listAddress";

const SORTS = ["at", "action", "label"];
const SCHEDULED_PAGE_SIZE = 50;

/**
 * Everything scheduled to be published or unpublished, soonest first, each to move, do now, remove, or retry (SCHED-1).
 * The one table, sorted and paged here: what is scheduled is a short list, read whole.
 */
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
  const address = useListAddress({ name: "$scheduled", here: () => `${env.basePath}/scheduled`, defaultSize: SCHEDULED_PAGE_SIZE, sortable: (field) => SORTS.includes(field) });
  const sorted = createMemo(() => {
    const sort = address.view().sort;
    if (!sort) return items();
    const key = (item: ScheduledChange) => (sort.field === "label" ? item.label.toLowerCase() : sort.field === "action" ? item.action : item.at);
    return [...items()].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0) * (sort.direction === "desc" ? -1 : 1));
  });
  const shown = () => sorted().slice((address.view().page - 1) * address.size(), address.view().page * address.size());
  const columns: TableColumn<ScheduledChange>[] = [
    { id: "at", header: "When", sortable: true, cell: (item) => <time datetime={item.at}>{showWhen(item.at)}</time> },
    {
      id: "action",
      header: "Change",
      sortable: true,
      capped: true,
      cell: (item) => (
        <span class="cms-truncate" ref={fullText()}>
          {item.action === "publish" ? "Publish" : "Unpublish"}
          <Show when={item.error}>{(error) => <span class="cms-schedule-error"> (failed: {error()})</span>}</Show>
        </span>
      ),
    },
    {
      id: "label",
      header: "Entry",
      sortable: true,
      fill: true,
      cell: (item) => (
        <span class="cms-truncate" ref={fullText()}>
          <a class="cms-table-primary" {...env.router.link(editUrl(item.entry, item.type, item.page))}>
            {item.label}
          </a>{" "}
          <span class="cms-muted">{typeLabel(env.config, item.type)}</span>
        </span>
      ),
    },
    {
      id: "$actions",
      header: "Actions",
      hidden: true,
      fixed: true,
      cell: (item) => (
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
      ),
    },
  ];
  return (
    <div class="cms-page" data-list="">
      <PageHeader title="Scheduled" />
      <p class="cms-muted">Everything set to publish or unpublish later. These run on their own, even if no one is signed in. A scheduled publish uses the draft as it stands at that time.</p>
      <Loading
        fallback={
          <div class="cms-table-wrap">
            <div class="cms-table-loading">
              <Skeleton lines={4} />
            </div>
          </div>
        }
      >
        <DataTable
          label="Scheduled"
          layoutKey="scheduled"
          columns={columns}
          rows={shown()}
          rowKey={(item) => item.id}
          sort={address.view().sort ? { column: address.view().sort!.field, direction: address.view().sort!.direction } : { column: "at", direction: "asc" }}
          onSort={address.sortBy}
          widths={address.widths()}
          onResize={address.resize}
          empty={<EmptyState icon={CalendarClock} title="Nothing scheduled" description="To schedule a publish or unpublish, open a page or entry and choose Schedule." />}
          footer={<Pager page={address.view().page} size={address.size()} total={sorted().length} onPage={address.page} onSize={address.setSize} />}
        />
      </Loading>
      <ScheduleDialog open={editing() !== null} entry={editing()?.entry ?? ""} title={editing()?.label ?? ""} editing={editing()} onClose={() => setEditing(null)} onChanged={reload} />
    </div>
  );
}
