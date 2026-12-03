import { siteDate, siteDay, zoneLabel } from "@cms/core";
import { Input } from "@cms/ui";
import { Show } from "solid-js";

const instant = (value: unknown): Date | undefined => (typeof value === "string" && !Number.isNaN(Date.parse(value)) ? new Date(value) : undefined);
/** "2026-12-01T17:00" for a datetime-local input, in the editor's own time zone. */
const local = (at: Date | undefined) => (at ? new Date(at.getTime() - at.getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : "");

/**
 * TZ-1: a date and time in the editor's own time zone, named with its offset on the date entered. TZ-4: where the site
 * shows another day for it, the field says which.
 */
export function DateTimeInput(props: { value: unknown; zone?: string; onChange: (value: string | undefined) => void }) {
  const at = () => instant(props.value);
  const siteShows = () => {
    const value = at();
    if (!value || !props.zone || siteDay(value, props.zone) === local(value).slice(0, 10)) return undefined;
    return siteDate(value, props.zone, { month: "long", day: "numeric", year: "numeric" });
  };
  return (
    <>
      <Input type="datetime-local" value={local(at())} onInput={(event) => props.onChange(event.currentTarget.value ? new Date(event.currentTarget.value).toISOString() : undefined)} />
      <p class="cms-muted">{zoneLabel(at() ?? new Date())}</p>
      <Show when={siteShows()}>{(day) => <p class="cms-muted">The site will show {day()}.</p>}</Show>
    </>
  );
}
