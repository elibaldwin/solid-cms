import { Show, createMemo } from "solid-js";
import { openStatus, type Hours, type HoursException } from "../hours";
import { useHydrated } from "../hydrated";

/**
 * Whether a restaurant is open right now, worked out in the visitor's browser from its hours, so a cached page is
 * never wrong about it. The server can't know when the page will be read, so it renders the plain label.
 */
export default function OpenNow(props: { location: { title: string; hours?: Hours[]; exceptions?: HoursException[] }; class?: string; id?: string }) {
  const ready = useHydrated();
  const status = createMemo(() => (ready() ? openStatus(props.location.hours ?? [], props.location.exceptions ?? [], new Date()) : undefined));
  return (
    <p id={props.id} class={["salt-open", props.class]} data-open={status() ? String(status()!.open) : undefined} role="status">
      <span class="salt-open-dot" aria-hidden="true" />
      <Show when={status()} fallback={<span>Opening hours for {props.location.title}</span>}>
        {(known) => <span>{known().text}</span>}
      </Show>
    </p>
  );
}
