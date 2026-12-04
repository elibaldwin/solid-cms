import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";

type Value = unknown;
const isObject = (value: Value): value is Record<string, Value> => typeof value === "object" && value !== null && !Array.isArray(value);
const cut = (text: string, length = 80) => (text.length > length ? `${text.slice(0, length - 1)}…` : text);

/** What an entry is called: its title, or whatever else names it. */
function labelOf(entry: Record<string, Value>): string {
  for (const key of ["title", "name", "displayName", "question", "shortName", "path", "url", "listKey"]) if (typeof entry[key] === "string" && entry[key]) return entry[key] as string;
  return typeof entry.id === "string" ? entry.id : "";
}

/** The text of a rich text document, run together. */
function textOf(node: Value): string {
  if (!isObject(node)) return "";
  if (typeof node.text === "string") return node.text;
  return Array.isArray(node.content) ? node.content.map(textOf).join(" ") : "";
}

/**
 * How a prop's value reads in a line (NEEDS-3): text cut short; a referenced entry by its name and what was read of
 * it; a query's result by its count and first few entries; anything else by its size.
 */
function summary(value: Value): string {
  if (value === undefined || value === null || value === "") return "";
  if (typeof value === "string") return cut(value);
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) {
    const named = value.filter(isObject).map(labelOf).filter(Boolean);
    return named.length > 0 ? `${value.length}: ${cut(named.slice(0, 3).join(", "))}` : value.length === 1 ? "1 item" : `${value.length} items`;
  }
  if (isObject(value)) {
    if (Array.isArray(value.items) && typeof value.total === "number") {
      const first = value.items.filter(isObject).map(labelOf).filter(Boolean).slice(0, 3);
      return `${value.total} found${first.length > 0 ? `: ${cut(first.join(", "))}` : ""}`;
    }
    if (value.type === "doc") return cut(textOf(value));
    if (typeof value.id === "string" && typeof value.type === "string") {
      // A resolved reference: its name, then the other values its projection read.
      const details = Object.entries(value)
        .filter(([key, inner]) => !["id", "type"].includes(key) && inner !== undefined && inner !== null && inner !== "" && labelOf(value) !== inner)
        .map(([key, inner]) => `${key}: ${summary(inner)}`)
        .filter((line) => !line.endsWith(": "));
      return cut([labelOf(value), ...details].join(" · "), 160);
    }
    if (typeof value.url === "string") return cut(value.url);
    const inner = Object.entries(value).map(([key, each]) => [key, summary(each)] as const).filter(([, each]) => each !== "");
    return inner.length > 0 ? cut(inner.map(([key, each]) => `${key}: ${each}`).join(" · "), 160) : "";
  }
  return "";
}

/** What an undrawn component shows a reader: its slots' blocks, in order, with no element of its own (COVER-3). */
export function drawChildren(slots: readonly string[], props: Record<string, unknown>): JSX.Element {
  return <For each={slots}>{(slot) => props[slot] as JSX.Element}</For>;
}

/**
 * A stand-in for an imported component (fixed decisions: placeholders only). It says which component it is, lists the
 * props that are set, with the data they received, and draws its slots, so a page's structure and content can be seen
 * and edited.
 */
export function drawPlaceholder(label: string, slots: readonly string[], props: Record<string, unknown> & { id?: string; class?: string }): JSX.Element {
  const set = () =>
    Object.keys(props)
      .filter((name) => name !== "id" && name !== "class" && !slots.includes(name))
      .map((name) => [name, summary(props[name])] as const)
      .filter(([, value]) => value !== "" && value !== "0 found");
  return (
    <div id={props.id} class={["cms-placeholder", props.class]} data-component={label}>
      <p class="cms-placeholder-name">{label}</p>
      <Show when={set().length > 0}>
        <dl>
          <For each={set()}>
            {(entry) => (
              <>
                <dt>{entry[0]}</dt>
                <dd data-prop={entry[0]}>{entry[1]}</dd>
              </>
            )}
          </For>
        </dl>
      </Show>
      <For each={slots}>{(slot) => <div class="cms-placeholder-slot">{props[slot] as JSX.Element}</div>}</For>
    </div>
  );
}
