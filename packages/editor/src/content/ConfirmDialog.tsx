import type { JSX } from "@solidjs/web";
import { Button, Callout, Dialog } from "@cms/ui";
import { For, Show, createEffect, createSignal } from "solid-js";
import type { ScheduledChange } from "../api";
import { useEnv } from "../shell/env";
import { showWhen } from "./ScheduleDialog";

/** Asks before an action that can't simply be taken back, saying what it will do (UNDO-4). */
export function ConfirmDialog(props: { open: boolean; title: string; confirm: string; danger?: boolean; busy?: boolean; onConfirm: () => void; onClose: () => void; children: JSX.Element }) {
  return (
    <Dialog
      open={props.open}
      onClose={props.onClose}
      title={props.title}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={() => props.onClose()}>
            Cancel
          </Button>
          <Button variant={props.danger === false ? "primary" : "danger"} loading={props.busy} disabled={props.busy} onClick={() => props.onConfirm()}>
            {props.confirm}
          </Button>
        </>
      }
    >
      <div class="cms-fields">{props.children}</div>
    </Dialog>
  );
}

/**
 * Asks before a draft is discarded (UNDO-1), saying what goes: every change saved since the last publish, with its
 * date, and any scheduled publish, with its time, since it would have published them.
 */
export function DiscardDialog(props: { open: boolean; entry: string; noun: string; publishedAt?: string | null | undefined; onConfirm: () => void; onClose: () => void }) {
  const env = useEnv();
  const [publishes, setPublishes] = createSignal<ScheduledChange[]>([]);
  createEffect(
    () => (props.open ? props.entry : undefined),
    (entry) => {
      setPublishes([]);
      if (entry !== undefined) void env.api.listScheduled(entry).then((items) => setPublishes(items.filter((item) => item.action === "publish")));
    },
  );
  return (
    <ConfirmDialog open={props.open} title="Discard unpublished changes?" confirm="Discard draft" onConfirm={props.onConfirm} onClose={props.onClose}>
      <p>
        You'll lose every change made since this {props.noun} was last published{props.publishedAt ? ` on ${showWhen(props.publishedAt)}` : ""}. The {props.noun} reverts to its
        published version.
      </p>
      <Show when={publishes().length > 0}>
        <Callout tone="warning" title={publishes().length === 1 ? "This also cancels its scheduled publish" : "This also cancels its scheduled publishes"} role="note">
          <ul class="cms-issues" aria-label="Scheduled publishes removed">
            <For each={publishes()}>{(item) => <li>Publish {showWhen(item.at)}</li>}</For>
          </ul>
          <p>{publishes().length === 1 ? "Once the draft is discarded, the scheduled publish will not occur." : "Once the draft is discarded, the scheduled publishes will not occur."}</p>
        </Callout>
      </Show>
      <p class="cms-muted">This action can be reverted. The draft is also saved in the {props.noun}'s history as “Discarded draft”.</p>
    </ConfirmDialog>
  );
}
