import type { JSX } from "@solidjs/web";
import { For, Show, createUniqueId } from "solid-js";
import { Icon, type IconNode } from "./Icon";

export interface TabItem<T extends string = string> {
  value: T;
  label: string;
  icon?: IconNode;
  /** A small mark after the label: a count, or a dot for "has problems". */
  badge?: string | undefined;
}

/**
 * A tab list and the panel for the chosen tab. The caller renders the chosen tab's content as children.
 * Arrow keys move between tabs and choose them; Tab goes from the list into the panel.
 */
export function Tabs<T extends string>(props: {
  tabs: readonly TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  /** Stretch the tabs across the container. */
  fill?: boolean;
  /** Controls shown at the end of the tab row. */
  actions?: JSX.Element;
  class?: string;
  children: JSX.Element;
}) {
  const id = createUniqueId();
  let list: HTMLDivElement | undefined;
  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const count = props.tabs.length;
    const next =
      event.key === "ArrowRight" ? (index + 1) % count : event.key === "ArrowLeft" ? (index - 1 + count) % count : event.key === "Home" ? 0 : event.key === "End" ? count - 1 : -1;
    if (next < 0) return;
    event.preventDefault();
    props.onChange(props.tabs[next]!.value);
    list?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus();
  };
  return (
    <div class={["cms-tabs", props.class]}>
      <div class="cms-tabs-bar">
        <div ref={list} role="tablist" aria-label={props.label} class="cms-tablist" data-fill={props.fill ? "" : undefined}>
          <For each={props.tabs} keyed={(tab) => tab.value}>
            {(tab, index) => (
              <button
                type="button"
                role="tab"
                class="cms-tab"
                id={`${id}-tab-${tab().value}`}
                aria-selected={tab().value === props.value ? "true" : "false"}
                aria-controls={`${id}-panel`}
                tabindex={tab().value === props.value ? 0 : -1}
                onClick={() => props.onChange(tab().value)}
                onKeyDown={(event) => onKeyDown(event, index())}
              >
                <Show when={tab().icon}>{(icon) => <Icon icon={icon()} />}</Show>
                {tab().label}
                <Show when={tab().badge}>
                  <span class="cms-tab-badge">{tab().badge}</span>
                </Show>
              </button>
            )}
          </For>
        </div>
        {props.actions}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${props.value}`} class="cms-tabpanel">
        {props.children}
      </div>
    </div>
  );
}
