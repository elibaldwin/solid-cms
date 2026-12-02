import { Badge, tooltip } from "@cms/ui";
import { Show } from "solid-js";
import type { ScheduleMark } from "../api";
import type { SaveStatus } from "./draft";

const year = new Date().getFullYear();
const shortWhen = (iso: string) => {
  const date = new Date(iso);
  return new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", ...(date.getFullYear() === year ? {} : { year: "numeric" }), hour: "numeric", minute: "2-digit" }).format(date);
};

/** A time in a list, without its hour when the list is short of room (SMALL-13). */
export const shortTime = (iso: string | undefined, tight: boolean) => {
  if (!iso) return "";
  const date = new Date(iso);
  return new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", ...(date.getFullYear() === year ? {} : { year: "numeric" }), ...(tight ? {} : { hour: "numeric", minute: "2-digit" }) }).format(date);
};

/** What a scheduled publish publishes, said beside it (SCHED-4). */
export const SCHEDULED_NOTE = "Any edits made before then will be published too.";

/** Where an entry stands, as its status reads (SCHED-2, SCHED-3). Never about whether edits are saved. */
export function standing(entry: { published: boolean; draft: boolean; scheduled?: ScheduleMark | undefined }): string {
  const mark = entry.scheduled;
  if (mark?.error) return `Scheduled ${mark.action} failed`;
  if (mark) return `Scheduled · ${mark.action === "publish" ? "publishes" : "unpublishes"} ${shortWhen(mark.at)}`;
  return entry.published ? (entry.draft ? "Published · unpublished changes" : "Published") : "Draft";
}

/** Whether the editor's own edits are saved (SCHED-3). Never about whether they are published. */
export function saveLabel(save: SaveStatus, conflict: boolean): string {
  if (conflict) return "Not saved · edited by someone else";
  return save === "saving" ? "Saving…" : save === "dirty" || save === "failed" ? "Not saved" : "Saved";
}

/** The status in a list short of room: one word, the whole of it still read out (SMALL-13). */
function shortStanding(entry: { published: boolean; draft: boolean; scheduled?: ScheduleMark | undefined }): string {
  if (entry.scheduled) return entry.scheduled.error ? "Failed" : "Scheduled";
  return entry.published ? (entry.draft ? "Changed" : "Published") : "Draft";
}

/** Where an entry stands: never published, published, published with saved changes that aren't, or scheduled. */
export function PublicationBadge(props: { published: boolean; draft: boolean; scheduled?: ScheduleMark | undefined; class?: string; short?: boolean }) {
  const tone = () => (props.scheduled?.error ? "danger" : props.scheduled ? "accent" : props.published ? (props.draft ? "warning" : "success") : "neutral");
  return (
    <Badge tone={tone()} class={props.class}>
      <Show when={props.short && shortStanding(props) !== standing(props)} fallback={standing(props)}>
        <span aria-hidden="true">{shortStanding(props)}</span>
        <span class="cms-sr-only">{standing(props)}</span>
      </Show>
    </Badge>
  );
}

/**
 * The status in an editor: the badge, and for a scheduled entry a button that opens the schedule dialog, to change
 * the time or remove it (SCHED-2). With `onChanges`, unpublished changes are a button that shows them. With `note`, what a scheduled publish publishes is said beside it; without, in its tooltip.
 */
export function EntryStatus(props: { published: boolean; draft: boolean; scheduled?: ScheduleMark | undefined; onSchedule: () => void; onChanges?: () => void; note?: boolean }) {
  const publishing = () => props.scheduled?.action === "publish" && !props.scheduled.error;
  // With unpublished changes, the status is where the question of what they are arises (DIFF-1).
  const badge = () => (
    <Show when={props.onChanges && props.published && props.draft} fallback={<PublicationBadge class="cms-publication" published={props.published} draft={props.draft} />}>
      <button type="button" class="cms-status-button" ref={tooltip(() => "See what changed")} aria-haspopup="dialog" onClick={() => props.onChanges?.()}>
        <PublicationBadge class="cms-publication" published={props.published} draft={props.draft} />
      </button>
    </Show>
  );
  return (
    <Show when={props.scheduled} fallback={badge()}>
      <button
        type="button"
        class="cms-status-button"
        ref={tooltip(() => (props.note || !publishing() ? "Click to change or remove the schedule" : `${SCHEDULED_NOTE} Click to change or remove the schedule.`))}
        aria-haspopup="dialog"
        onClick={() => props.onSchedule()}
      >
        <PublicationBadge class="cms-publication" published={props.published} draft={props.draft} scheduled={props.scheduled} />
      </button>
      <Show when={props.note && publishing()}>
        <span class="cms-muted cms-status-note">{SCHEDULED_NOTE}</span>
      </Show>
    </Show>
  );
}
