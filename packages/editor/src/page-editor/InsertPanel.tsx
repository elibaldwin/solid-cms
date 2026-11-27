import { FRAGMENT, FRAGMENT_TYPE, regionOfFragment, type CmsConfig } from "@cms/core";
import { EmptyState, Icon, Input, SegmentedControl, tooltip, type IconNode } from "@cms/ui";
import { ChevronRight, Component, Search } from "@cms/ui/icons";
import type { JSX } from "@solidjs/web";
import { For, Show, createMemo, createSignal, createUniqueId } from "solid-js";
import { componentIcon } from "../shell/icons";
import { componentLabel } from "../shell/labels";
import { startDrag } from "./drag";
import { insertGroups } from "./insert-groups";
import type { Session } from "./session";
import { loneSlot } from "./slots";

const FRAGMENTS = "Fragments";

/**
 * What can be added where the insertion point is: searchable, in the config's groups (INSERT-1). A group folds and
 * says how many it holds; a person's folding is kept over the config's (INSERT-4). Fragments are a section of their
 * own, folded to start, one to a row (INSERT-5). Click to add at the insertion point, or drag onto the canvas or the outline.
 */
export function InsertPanel(props: {
  config: CmsConfig;
  session: Session;
  frame: () => HTMLIFrameElement | undefined;
  target: string;
  /** The groups this person has folded (true) or opened (false). */
  folded: Readonly<Record<string, boolean>>;
  onFold: (group: string, folded: boolean) => void;
}) {
  const [search, setSearch] = createSignal("");
  const typed = () => search().trim().toLowerCase();
  const groups = createMemo(() => {
    const names = props.session.addable().filter((name) => !typed() || componentLabel(props.config, name).toLowerCase().includes(typed()));
    return insertGroups(props.config, names).map((group) => ({
      ...group,
      items: group.items.map((name) => ({ name, label: componentLabel(props.config, name), icon: componentIcon(props.config, name) as IconNode })),
    }));
  });
  // A search shows its matches from every group, folded or not.
  const open = (group: string, startsFolded: boolean) => typed() !== "" || !(props.folded[group] ?? startsFolded);
  const hasFragments = () => props.config.types.has(FRAGMENT_TYPE);
  const fragments = createMemo(() => props.session.fragmentsHere().filter((each) => !typed() || each.fragment.name.toLowerCase().includes(typed())));
  const nothing = () => groups().length === 0 && !fragments().some((each) => each.ok);
  const placeable = () => props.session.state.library.filter((fragment) => !regionOfFragment(props.config, fragment.id)).length;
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

  // Read inside JSX: a row of <For> is drawn untracked, so what changes is passed as accessors.
  const section = (name: string, count: () => number, isOpen: () => boolean, body: () => JSX.Element) => (
    <div class="cms-insert-group" role="group" aria-label={name}>
      <h3 class="cms-insert-heading">
        <button type="button" class="cms-insert-fold" aria-expanded={isOpen() ? "true" : "false"} disabled={typed() !== ""} onClick={() => props.onFold(name, isOpen())}>
          <Icon icon={ChevronRight} size="sm" class="cms-insert-chevron" />
          <span class="cms-caps">{name}</span>
          <span class="cms-insert-count">{count()}</span>
        </button>
      </h3>
      <Show when={isOpen()}>{body()}</Show>
    </div>
  );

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
          {(group) =>
            section(
              group.name,
              () => group.items.length,
              () => open(group.name, group.folded),
              () => (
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
                      <span class="cms-insert-label">{item.label}</span>
                    </button>
                  )}
                </For>
              </div>
              ),
            )
          }
        </For>
        <Show when={hasFragments() && (fragments().length > 0 || !search())}>
          {section(
            FRAGMENTS,
            () => fragments().length,
            () => open(FRAGMENTS, true),
            () => (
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
              <div class="cms-insert-fragments">
                <For each={fragments()}>
                  {(each) => {
                    const why = createUniqueId();
                    return (
                      <button
                        type="button"
                        class="cms-insert-fragment"
                        data-fragment=""
                        aria-label={`Add fragment ${each.fragment.name}`}
                        aria-disabled={each.ok ? undefined : "true"}
                        aria-describedby={each.ok ? undefined : why}
                        ref={tooltip(() => each.reason)}
                        onClick={() => {
                          if (each.ok) props.session.addFragment(each.fragment.id);
                        }}
                        onPointerDown={startDrag(props.session, props.frame, () => ({ type: FRAGMENT, fragment: each.fragment.id, roots: each.fragment.roots }))}
                      >
                        <span class="cms-insert-icon" aria-hidden="true">
                          <Icon icon={Component} />
                        </span>
                        <span class="cms-insert-fragment-text">
                          <span class="cms-insert-fragment-name">{each.fragment.name}</span>
                          <span class="cms-insert-fragment-roots">{each.fragment.roots.map((name) => componentLabel(props.config, name)).join(", ")}</span>
                        </span>
                        <Show when={each.reason}>
                          <span class="cms-sr-only" id={why}>
                            {each.reason}
                          </span>
                        </Show>
                      </button>
                    );
                  }}
                </For>
              </div>
            </Show>
            ),
          )}
        </Show>
      </div>
    </section>
  );
}
