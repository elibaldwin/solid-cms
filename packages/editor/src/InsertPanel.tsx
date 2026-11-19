import type { CmsConfig } from "@cms/core";
import { EmptyState, Icon, Input, type IconNode } from "@cms/ui";
import { Component, Search } from "@cms/ui/icons";
import { componentIcon } from "./icons";
import { For, Show, createMemo, createSignal } from "solid-js";
import { startDrag } from "./drag";
import { componentLabel } from "./labels";
import type { Session } from "./session";

const DEFAULT_GROUP = "Components";

/**
 * What can be added where the insertion point is: searchable, grouped as the components declare.
 * Click to add at the insertion point, or drag onto the canvas or the outline.
 */
export function InsertPanel(props: { config: CmsConfig; session: Session; frame: () => HTMLIFrameElement | undefined; target: string }) {
  const [search, setSearch] = createSignal("");
  const groups = createMemo(() => {
    const typed = search().trim().toLowerCase();
    const byGroup = new Map<string, { name: string; label: string; icon: IconNode }[]>();
    for (const name of props.session.addable()) {
      const def = props.config.components.get(name);
      const label = componentLabel(props.config, name);
      if (typed && !label.toLowerCase().includes(typed)) continue;
      const group = def?.group ?? DEFAULT_GROUP;
      byGroup.set(group, [...(byGroup.get(group) ?? []), { name, label, icon: componentIcon(props.config, name) }]);
    }
    return [...byGroup].map(([title, items]) => ({ title, items }));
  });

  return (
    <section class="cms-insert" aria-label="Add block">
      <div class="cms-insert-head">
        <Input type="search" aria-label="Search blocks" placeholder="Search blocks" leading={<Icon icon={Search} size="sm" />} value={search()} onInput={(event) => setSearch(event.currentTarget.value)} />
        <p class="cms-insert-target cms-muted">
          Adds <strong>{props.target}</strong>
        </p>
      </div>
      <div class="cms-insert-body">
        <For
          each={groups()}
          fallback={
            <EmptyState size="sm" title={search() ? "No blocks match" : "Nothing can be added here"} description={search() ? "Try a different word." : "This place doesn't accept any more blocks."} />
          }
        >
          {(group) => (
            <div class="cms-insert-group">
              <h3 class="cms-caps">{group.title}</h3>
              <div class="cms-insert-items">
                <For each={group.items}>
                  {(item) => (
                    <button
                      type="button"
                      class="cms-insert-item"
                      aria-label={`Add ${item.label}`}
                      onClick={() => props.session.add(item.name)}
                      onPointerDown={startDrag(props.session, props.frame, () => ({ type: item.name }))}
                    >
                      <span class="cms-insert-icon" aria-hidden="true">
                        <Icon icon={item.icon} />
                      </span>
                      {item.label}
                    </button>
                  )}
                </For>
              </div>
            </div>
          )}
        </For>
        <Show when={!search()}>
          <div class="cms-insert-group">
            <h3 class="cms-caps">Fragments</h3>
            <EmptyState size="sm" icon={Component} title="No fragments yet" description="Reusable groups of blocks will be listed here." />
          </div>
        </Show>
      </div>
    </section>
  );
}
