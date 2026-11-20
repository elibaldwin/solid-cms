import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";

/** How a prop's value reads in a line: text cut short, and the size of anything larger. */
function summary(value: unknown): string {
  if (value === undefined || value === null || value === "") return "";
  if (typeof value === "string") return value.length > 80 ? `${value.slice(0, 79)}…` : value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return value.length === 1 ? "1 item" : `${value.length} items`;
  if (typeof value === "object") {
    const named = value as { title?: unknown; name?: unknown; url?: unknown };
    const label = named.title ?? named.name ?? named.url;
    return typeof label === "string" ? label : "{…}";
  }
  return "";
}

/**
 * A stand-in for an imported component (fixed decisions: placeholders only). It says which component it is, lists the
 * props that are set, and draws its slots, so a page's structure and content can be seen and edited.
 */
export function drawPlaceholder(label: string, slots: readonly string[], props: Record<string, unknown> & { id?: string; class?: string }): JSX.Element {
  const set = () =>
    Object.keys(props)
      .filter((name) => name !== "id" && name !== "class" && !slots.includes(name))
      .map((name) => [name, summary(props[name])] as const)
      .filter(([, value]) => value !== "");
  return (
    <div id={props.id} class={["cms-placeholder", props.class]} data-component={label}>
      <p class="cms-placeholder-name">{label}</p>
      <Show when={set().length > 0}>
        <dl>
          <For each={set()}>
            {(entry) => (
              <>
                <dt>{entry[0]}</dt>
                <dd>{entry[1]}</dd>
              </>
            )}
          </For>
        </dl>
      </Show>
      <For each={slots}>{(slot) => <div class="cms-placeholder-slot">{props[slot] as JSX.Element}</div>}</For>
    </div>
  );
}
