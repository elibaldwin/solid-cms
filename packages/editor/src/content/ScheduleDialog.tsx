import { zoneLabel } from "@cms/core";
import { Button, Callout, Dialog, Field, Input, Select, useToast, type ToastInput } from "@cms/ui";
import { For, Show, createEffect, createSignal, untrack } from "solid-js";
import type { EditorApi, ScheduledChange } from "../api";
import { useEnv } from "../shell/env";

const when = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
/** A date and time as the editor shows it, in the editor's own time zone. */
export const showWhen = (iso: string) => when.format(new Date(iso));
/** "2027-03-20T10:00" for a datetime-local input, in the editor's time zone. */
const localInput = (time: Date) => new Date(time.getTime() - time.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
/** An hour from now, to the minute. */
const inAnHour = () => {
  const soon = new Date(Date.now() + 60 * 60 * 1000);
  soon.setSeconds(0, 0);
  return localInput(soon);
};

/**
 * Takes a scheduled change off the list, and says so with a way to put it back (SCHED-1). `after` runs once the list
 * has changed, either way.
 */
export async function removeSchedule(api: Pick<EditorApi, "unscheduleChange" | "scheduleChange">, toast: { show(toast: ToastInput): void } | undefined, item: Pick<ScheduledChange, "id" | "entry" | "action" | "at">, after: () => void): Promise<void> {
  const result = await api.unscheduleChange(item.id);
  if (!result.ok) {
    toast?.show({ title: "Couldn't remove the schedule", description: result.issues.map((issue) => issue.message).join("; "), tone: "danger" });
    return;
  }
  after();
  toast?.show({
    title: "Schedule removed",
    description: `The ${item.action === "publish" ? "publish" : "unpublish"} on ${showWhen(item.at)} is cancelled.`,
    action: {
      label: "Undo",
      name: "Undo the removal",
      onSelect: () =>
        void api.scheduleChange(item.entry, item.action, item.at).then((back) => {
          if (!back.ok) toast?.show({ title: "Couldn't restore the schedule", description: back.issues.map((issue) => issue.message).join("; "), tone: "danger" });
          after();
        }),
    },
  });
}

/**
 * Schedules a publish or an unpublish of one entry, and lists, changes and removes what is already scheduled for it.
 * With `editing`, it opens on that change, filled in, to move it (SCHED-1).
 */
export function ScheduleDialog(props: { open: boolean; entry: string; title: string; editing?: ScheduledChange | null; onClose: () => void; onChanged?: () => void }) {
  const env = useEnv();
  const toast = useToast();
  const [items, setItems] = createSignal<ScheduledChange[]>([]);
  const [action, setAction] = createSignal<"publish" | "unpublish">("publish");
  const [at, setAt] = createSignal(inAnHour());
  const [changing, setChanging] = createSignal<string | null>(null);
  const [problem, setProblem] = createSignal<string>();
  const [busy, setBusy] = createSignal(false);
  const refresh = async (entry: string) => setItems(await env.api.listScheduled(entry));
  const changed = () => {
    void refresh(untrack(() => props.entry));
    props.onChanged?.();
  };
  /** The form, filled in from a change already scheduled, or fresh for a new one. */
  const fill = (item: ScheduledChange | null | undefined) => {
    setProblem(undefined);
    setChanging(item?.id ?? null);
    setAction(item?.action ?? "publish");
    setAt(item ? localInput(new Date(item.at)) : inAnHour());
  };
  // On opening: the change it was opened for, or a fresh time; no old problem; and this entry's list.
  createEffect(
    () => (props.open ? { entry: props.entry, editing: props.editing } : undefined),
    (opened) => {
      if (opened === undefined) return;
      fill(opened.editing);
      void refresh(opened.entry);
    },
  );
  const schedule = async () => {
    const time = new Date(at());
    if (Number.isNaN(time.getTime())) return setProblem("Choose a date and time.");
    // SCHED-6: nothing is scheduled for a time that has passed.
    if (time.getTime() < Date.now()) return setProblem("Pick a time in the future.");
    setBusy(true);
    const moving = changing();
    const result = moving ? await env.api.rescheduleChange(moving, action(), time.toISOString()) : await env.api.scheduleChange(props.entry, action(), time.toISOString());
    setBusy(false);
    if (!result.ok) return setProblem(result.issues.map((issue) => issue.message).join("; "));
    setProblem(undefined);
    toast?.show({ title: moving ? "Schedule changed" : action() === "publish" ? "Publish scheduled" : "Unpublish scheduled", description: showWhen(time.toISOString()), tone: "success" });
    fill(null);
    changed();
    // Opened to move one change, it is done once that one has moved.
    if (moving && moving === props.editing?.id) props.onClose();
  };
  return (
    <Dialog open={props.open} onClose={props.onClose} title="Schedule" size="sm" description={`Pick a time to automatically publish or unpublish “${props.title}”.`}>
      <Show when={items().length > 0}>
        <ul class="cms-schedule-list" aria-label="Scheduled">
          <For each={items()}>
            {(item) => (
              <li data-changing={changing() === item.id ? "" : undefined}>
                <span>
                  <strong>{item.action === "publish" ? "Publish" : "Unpublish"}</strong> {showWhen(item.at)}
                </span>
                <span class="cms-row-actions">
                  <Button size="sm" variant="ghost" aria-label={`Reschedule ${item.action} ${showWhen(item.at)}`} onClick={() => fill(item)}>
                    Reschedule
                  </Button>
                  <Button size="sm" variant="ghost" aria-label={`Remove ${item.action} ${showWhen(item.at)}`} onClick={() => void removeSchedule(env.api, toast, item, changed)}>
                    Remove
                  </Button>
                </span>
                <Show when={item.error}>
                  {(error) => (
                    <Callout tone="danger" title="This scheduled change failed">
                      {error()}
                    </Callout>
                  )}
                </Show>
              </li>
            )}
          </For>
        </ul>
      </Show>
      <form
        class="cms-fields"
        onSubmit={(event) => {
          event.preventDefault();
          void schedule();
        }}
      >
        <Field label="Change" help={action() === "publish" ? "Publishes the draft as it stands at that time, including any edits made before then." : "Takes it off the site at that time. It stays here as a draft."}>
          <Select
            value={action()}
            onChange={(event) => setAction(event.currentTarget.value as "publish" | "unpublish")}
            options={[
              { value: "publish", label: "Publish the draft" },
              { value: "unpublish", label: "Unpublish" },
            ]}
          />
        </Field>
        <Field label="When" required error={problem()} help={zoneLabel(at() && !Number.isNaN(Date.parse(at())) ? new Date(at()) : new Date())}>
          <Input type="datetime-local" value={at()} onInput={(event) => setAt(event.currentTarget.value)} />
        </Field>
        {/* SCHED-7: an entry has one publish and one unpublish scheduled at most. */}
        <Show when={items().find((item) => item.action === action() && item.id !== changing())}>
          {(standing) => (
            <p class="cms-muted" role="note">
              This replaces the {standing().action} scheduled for {showWhen(standing().at)}.
            </p>
          )}
        </Show>
        <div class="cms-dialog-actions">
          <Show when={changing()} fallback={<Button variant="ghost" onClick={() => props.onClose()}>Done</Button>}>
            <Button variant="ghost" onClick={() => fill(null)}>
              Keep current time
            </Button>
          </Show>
          <Button type="submit" variant="primary" loading={busy()} disabled={busy()}>
            {changing() ? "Save change" : "Schedule"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
