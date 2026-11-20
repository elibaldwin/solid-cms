import { Button, Callout, Dialog, Field, Input, Select, useToast } from "@cms/ui";
import { For, Show, createEffect, createSignal } from "solid-js";
import type { ScheduledChange } from "../api";
import { useEnv } from "../shell/env";

const when = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
/** A date and time as the editor shows it, in the editor's own time zone. */
export const showWhen = (iso: string) => when.format(new Date(iso));
/** "2027-03-20T10:00" for a datetime-local input, an hour from now, in the editor's time zone. */
const inAnHour = () => {
  const soon = new Date(Date.now() + 60 * 60 * 1000);
  soon.setSeconds(0, 0);
  return new Date(soon.getTime() - soon.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

/** Schedules a publish or an unpublish of one entry, and lists and cancels what is already scheduled for it. */
export function ScheduleDialog(props: { open: boolean; entry: string; title: string; onClose: () => void }) {
  const env = useEnv();
  const toast = useToast();
  const [items, setItems] = createSignal<ScheduledChange[]>([]);
  const [action, setAction] = createSignal<"publish" | "unpublish">("publish");
  const [at, setAt] = createSignal(inAnHour());
  const [problem, setProblem] = createSignal<string>();
  const [busy, setBusy] = createSignal(false);
  const refresh = async (entry: string) => setItems(await env.api.listScheduled(entry));
  // On opening: a fresh time, no old problem, and this entry's list.
  createEffect(
    () => (props.open ? props.entry : undefined),
    (entry) => {
      if (entry === undefined) return;
      setProblem(undefined);
      setAt(inAnHour());
      void refresh(entry);
    },
  );
  const schedule = async () => {
    const time = new Date(at());
    if (Number.isNaN(time.getTime())) return setProblem("Choose a date and time.");
    setBusy(true);
    const result = await env.api.scheduleChange(props.entry, action(), time.toISOString());
    setBusy(false);
    if (!result.ok) return setProblem(result.issues.map((issue) => issue.message).join("; "));
    setProblem(undefined);
    toast?.show({ title: action() === "publish" ? "Publish scheduled" : "Unpublish scheduled", description: showWhen(time.toISOString()), tone: "success" });
    await refresh(props.entry);
  };
  const cancel = async (id: string) => {
    await env.api.unscheduleChange(id);
    await refresh(props.entry);
  };
  return (
    <Dialog open={props.open} onClose={props.onClose} title="Schedule" size="sm" description={`Publish or unpublish “${props.title}” at a set time. It happens on the server, whether or not anyone has the editor open.`}>
      <Show when={items().length > 0}>
        <ul class="cms-schedule-list" aria-label="Scheduled">
          <For each={items()}>
            {(item) => (
              <li>
                <span>
                  <strong>{item.action === "publish" ? "Publish" : "Unpublish"}</strong> {showWhen(item.at)}
                </span>
                <Button size="sm" variant="ghost" onClick={() => void cancel(item.id)}>
                  Cancel
                </Button>
                <Show when={item.error}>
                  {(error) => (
                    <Callout tone="danger" title="This didn't happen">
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
        <Field label="Change">
          <Select
            value={action()}
            onChange={(event) => setAction(event.currentTarget.value as "publish" | "unpublish")}
            options={[
              { value: "publish", label: "Publish the current draft" },
              { value: "unpublish", label: "Unpublish" },
            ]}
          />
        </Field>
        <Field label="When" required error={problem()}>
          <Input type="datetime-local" value={at()} onInput={(event) => setAt(event.currentTarget.value)} />
        </Field>
        <div class="cms-dialog-actions">
          <Button variant="ghost" onClick={() => props.onClose()}>
            Done
          </Button>
          <Button type="submit" variant="primary" loading={busy()} disabled={busy()}>
            Schedule
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
