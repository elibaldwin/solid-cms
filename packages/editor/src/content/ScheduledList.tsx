import { Button, EmptyState, Skeleton, fullText } from "@cms/ui";
import { CalendarClock } from "@cms/ui/icons";
import { For, Loading, Show, createMemo, createSignal } from "solid-js";
import { FRAGMENT_TYPE } from "@cms/core";
import { PageHeader } from "../shell/AppShell";
import { useEnv } from "../shell/env";
import { showWhen } from "./ScheduleDialog";
import { typeLabel } from "../shell/labels";

/** Everything scheduled to be published or unpublished, soonest first, with a way to cancel each. */
export function ScheduledList() {
  const env = useEnv();
  const [version, setVersion] = createSignal(0);
  const items = createMemo(() => (version(), env.api.listScheduled()));
  const editUrl = (entry: string, type: string, page: boolean) =>
    page ? `${env.basePath}/pages/${encodeURIComponent(entry)}` : type === FRAGMENT_TYPE ? `${env.basePath}/fragments/${encodeURIComponent(entry)}` : `${env.basePath}/content/${type}/${encodeURIComponent(entry)}`;
  const cancel = async (id: string) => {
    await env.api.unscheduleChange(id);
    setVersion(version() + 1);
  };
  return (
    <div class="cms-page">
      <PageHeader title="Scheduled" />
      <p class="cms-muted">Changes set to happen at a time of their own. The server makes them, whether or not anyone is signed in.</p>
      <div class="cms-table-wrap">
        <Loading fallback={<Skeleton lines={4} />}>
          <table class="cms-table">
            <thead>
              <tr>
                <th scope="col">When</th>
                <th scope="col">Change</th>
                <th scope="col">Entry</th>
                <th scope="col" class="cms-table-narrow">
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
                      <EmptyState icon={CalendarClock} title="Nothing is scheduled." description="Schedule a publish or an unpublish from a page's menu or an entry's form." />
                    </td>
                  </tr>
                }
              >
                {(item) => (
                  <tr>
                    <td>
                      <time datetime={item.at}>{showWhen(item.at)}</time>
                    </td>
                    <td>
                      <span class="cms-truncate" ref={fullText()}>
                        {item.action === "publish" ? "Publish" : "Unpublish"}
                        <Show when={item.error}>{(error) => <span class="cms-schedule-error"> (failed: {error()})</span>}</Show>
                      </span>
                    </td>
                    <td>
                      <span class="cms-truncate" ref={fullText()}>
                        <a class="cms-table-primary" {...env.router.link(editUrl(item.entry, item.type, item.page))}>
                          {item.label}
                        </a>{" "}
                        <span class="cms-muted">{typeLabel(env.config, item.type)}</span>
                      </span>
                    </td>
                    <td>
                      <Button size="sm" variant="ghost" onClick={() => void cancel(item.id)}>
                        Cancel
                      </Button>
                    </td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        </Loading>
      </div>
    </div>
  );
}
