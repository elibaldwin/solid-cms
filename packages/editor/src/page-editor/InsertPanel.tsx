import { FRAGMENT, FRAGMENT_TYPE, regionOfFragment, type CmsConfig } from "@cms/core";
import { EmptyState, Icon, Input, SegmentedControl, type IconNode } from "@cms/ui";
import { Component, Search } from "@cms/ui/icons";
import { componentIcon } from "../shell/icons";
import { For, Show, createMemo, createSignal } from "solid-js";
import { startDrag } from "./drag";
import { componentLabel } from "../shell/labels";
import type { Session } from "./session";
import { loneSlot } from "./slots";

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
  // Fragments are offered where every block at their top may go, and found by the same search.
  const hasFragments = () => props.config.types.has(FRAGMENT_TYPE);
  const fragments = createMemo(() => {
    const typed = search().trim().toLowerCase();
    return props.session.addableFragments().filter((fragment) => !typed || fragment.name.toLowerCase().includes(typed));
  });
  // A selected block whose one slot has no row in the outline: the panel offers to add inside it as well as after it (OUTLINE-2).
  const holder = createMemo(() => {
    const selected = props.session.state.selected;
    if (!selected || props.session.state.also.length > 0) return undefined;
    const slot = loneSlot(props.config, props.session.pathTo(selected).at(-1)?.type);
    return slot ? { block: selected, slot } : undefined;
  });
  const where = () => {
    const target = props.session.state.target;
    const at = holder();
    if (!target) return "after";
    return at && target.parent === at.block && target.slot === at.slot ? "inside" : undefined;
  };
  const nothing = () => groups().length === 0 && fragments().length === 0;
  // The layout regions' fragments are never content to place (LAYOUT-1).
  const placeable = () => props.session.state.library.filter((fragment) => !regionOfFragment(props.config, fragment.id)).length;

  return (
    <section class="cms-insert" aria-label="Add block">
      <div class="cms-insert-head">
        <Input type="search" aria-label="Search blocks" placeholder="Search blocks" leading={<Icon icon={Search} size="sm" />} value={search()} onInput={(event) => setSearch(event.currentTarget.value)} />
        <p class="cms-insert-target cms-muted">
          Adds <strong>{props.target}</strong>
        </p>
        <Show when={holder() && where()}>
          {(chosen) => (
            <SegmentedControl
              size="sm"
              fill
              label="Where to add"
              value={chosen()}
              onChange={(value) => {
                const at = holder();
                if (value === "inside" && at) props.session.setTarget(at.block, at.slot);
                else props.session.clearTarget();
              }}
              options={[
                { value: "after", label: "After" },
                { value: "inside", label: "Inside" },
              ]}
            />
          )}
        </Show>
      </div>
      <div class="cms-insert-body">
        <Show when={nothing()}>
          <EmptyState size="sm" title={search() ? "No blocks match" : "Nothing can be added here"} description={search() ? "Try a different search." : "This spot can't take any more blocks."} />
        </Show>
        <For each={groups()}>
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
        <Show when={hasFragments() && (fragments().length > 0 || !search())}>
          <div class="cms-insert-group" role="group" aria-label="Fragments">
            <h3 class="cms-caps">Fragments</h3>
            <Show
              when={fragments().length > 0}
              fallback={
                <EmptyState
                  size="sm"
                  icon={Component}
                  title={placeable() > 0 ? "No fragments fit here" : "No fragments yet"}
                  description={placeable() > 0 ? "A fragment can only go where all of its top-level blocks are allowed." : "To reuse a group of blocks, select them and choose “Create fragment”."}
                />
              }
            >
              <div class="cms-insert-items">
                <For each={fragments()}>
                  {(fragment) => (
                    <button
                      type="button"
                      class="cms-insert-item"
                      data-fragment=""
                      aria-label={`Add fragment ${fragment.name}`}
                      onClick={() => props.session.addFragment(fragment.id)}
                      onPointerDown={startDrag(props.session, props.frame, () => ({ type: FRAGMENT, fragment: fragment.id, roots: fragment.roots }))}
                    >
                      <span class="cms-insert-icon" aria-hidden="true">
                        <Icon icon={Component} />
                      </span>
                      {fragment.name}
                    </button>
                  )}
                </For>
              </div>
            </Show>
          </div>
        </Show>
      </div>
    </section>
  );
}
