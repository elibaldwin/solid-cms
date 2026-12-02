import type { JSX } from "@solidjs/web";
import { Check, ChevronDown, GripVertical } from "lucide";
import { For, Show, createMemo, createSignal, createUniqueId } from "solid-js";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { Input } from "./Input";
import { Popover, type TriggerProps } from "./Popover";
import type { Placement } from "./floating";

export interface MultiSelectOption {
  value: string;
  label: string;
  /** A muted note after the label. */
  detail?: string | undefined;
}

export interface MultiSelectListProps {
  /** Names the list for assistive tech. */
  label: string;
  options: readonly MultiSelectOption[];
  /** The chosen values, in their order. */
  value: readonly string[];
  onChange: (value: string[]) => void;
  /** The chosen come first, in their order, which is changed by dragging or with Alt and an arrow key. */
  reorder?: boolean;
  /** A search box above the list from this many options on. */
  searchFrom?: number;
  class?: string;
}

/**
 * Choosing several from a list (SEL-4): a list box whose options are ticked and unticked where they are, so it stays
 * open while ticking. Arrow keys move, Space or Enter ticks, Home and End go to the ends; a long list has a search above.
 */
export function MultiSelectList(props: MultiSelectListProps) {
  const id = createUniqueId();
  const [query, setQuery] = createSignal("");
  const [active, setActive] = createSignal(0);
  const [said, setSaid] = createSignal("");
  const [dragging, setDragging] = createSignal<{ value: string; over: number } | null>(null);
  let list: HTMLDivElement | undefined;

  const byValue = createMemo(() => new Map(props.options.map((option) => [option.value, option])));
  const ordered = createMemo(() => {
    if (!props.reorder) return props.options;
    const chosen = props.value.map((value) => byValue().get(value)).filter((option) => option !== undefined);
    return [...chosen, ...props.options.filter((option) => !props.value.includes(option.value))];
  });
  const shown = createMemo(() => {
    const words = query().trim().toLowerCase();
    return words ? ordered().filter((option) => option.label.toLowerCase().includes(words) || option.detail?.toLowerCase().includes(words)) : ordered();
  });
  const searchable = () => props.options.length >= (props.searchFrom ?? 8);
  const chosen = (value: string) => props.value.includes(value);
  const canMove = (option: MultiSelectOption | undefined) => !!props.reorder && !!option && chosen(option.value) && query().trim() === "";

  const toggle = (option: MultiSelectOption | undefined) => {
    if (!option) return;
    props.onChange(chosen(option.value) ? props.value.filter((each) => each !== option.value) : props.reorder ? [...props.value, option.value] : props.options.map((each) => each.value).filter((each) => each === option.value || props.value.includes(each)));
  };
  const moveTo = (value: string, to: number) => {
    const from = props.value.indexOf(value);
    const target = Math.max(0, Math.min(props.value.length - 1, to));
    if (from < 0 || from === target) return;
    const next = props.value.filter((each) => each !== value);
    next.splice(target, 0, value);
    props.onChange(next);
    setSaid(`${byValue().get(value)?.label ?? value}, ${target + 1} of ${next.length}`);
    setActive(target);
  };
  const go = (index: number) => {
    const count = shown().length;
    if (count === 0) return;
    const next = Math.max(0, Math.min(count - 1, index));
    setActive(next);
    list?.querySelectorAll<HTMLElement>('[role="option"]')[next]?.scrollIntoView({ block: "nearest" });
  };
  const onKeyDown = (event: KeyboardEvent, fromSearch: boolean) => {
    const current = shown()[active()];
    if ((event.key === "ArrowDown" || event.key === "ArrowUp") && event.altKey) {
      if (!canMove(current)) return;
      event.preventDefault();
      moveTo(current!.value, props.value.indexOf(current!.value) + (event.key === "ArrowDown" ? 1 : -1));
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      go(active() + (event.key === "ArrowDown" ? 1 : -1));
    } else if ((event.key === "Home" || event.key === "End") && !fromSearch) {
      event.preventDefault();
      go(event.key === "Home" ? 0 : shown().length - 1);
    } else if (event.key === "Enter" || (event.key === " " && !fromSearch)) {
      event.preventDefault();
      toggle(current);
    }
  };

  // Dragging a chosen option by its grip: where it would land is marked, and it moves when let go.
  const startDrag = (event: PointerEvent, option: MultiSelectOption) => {
    event.preventDefault();
    const grip = event.currentTarget as HTMLElement;
    grip.setPointerCapture(event.pointerId);
    setDragging({ value: option.value, over: props.value.indexOf(option.value) });
    const rows = () => [...(list?.querySelectorAll<HTMLElement>('[role="option"][aria-selected="true"]') ?? [])];
    const move = (moved: PointerEvent) => {
      const at = rows().findIndex((row) => moved.clientY < row.getBoundingClientRect().top + row.getBoundingClientRect().height / 2);
      setDragging({ value: option.value, over: at < 0 ? props.value.length - 1 : at });
    };
    const end = () => {
      grip.removeEventListener("pointermove", move);
      const drop = dragging();
      setDragging(null);
      if (drop) moveTo(drop.value, drop.over);
    };
    grip.addEventListener("pointermove", move);
    grip.addEventListener("pointerup", end, { once: true });
    grip.addEventListener("pointercancel", () => setDragging(null), { once: true });
  };

  return (
    <div class={["cms-multiselect", props.class]}>
      <Show when={searchable()}>
        <Input
          type="search"
          size="sm"
          aria-label={`Search ${props.label.toLowerCase()}`}
          aria-controls={`${id}-list`}
          aria-activedescendant={shown()[active()] ? `${id}-${active()}` : undefined}
          placeholder="Search"
          value={query()}
          onInput={(event) => {
            setQuery(event.currentTarget.value);
            setActive(0);
          }}
          onKeyDown={(event) => onKeyDown(event, true)}
        />
      </Show>
      <div
        ref={list}
        id={`${id}-list`}
        role="listbox"
        aria-multiselectable="true"
        aria-label={props.label}
        aria-activedescendant={shown()[active()] ? `${id}-${active()}` : undefined}
        aria-describedby={props.reorder ? `${id}-how` : undefined}
        tabindex="0"
        class="cms-multiselect-list"
        onKeyDown={(event) => onKeyDown(event, false)}
      >
        <For each={shown()} fallback={<div class="cms-listbox-empty">No matches</div>}>
          {(option, index) => (
            <div
              role="option"
              id={`${id}-${index()}`}
              class="cms-option cms-multiselect-option"
              aria-selected={chosen(option.value) ? "true" : "false"}
              data-active={active() === index() ? "" : undefined}
              data-drop={dragging() && dragging()!.value !== option.value && props.value.indexOf(option.value) === dragging()!.over ? "" : undefined}
              data-dragging={dragging()?.value === option.value ? "" : undefined}
              onPointerDown={(event) => event.preventDefault()}
              onPointerMove={() => setActive(index())}
              onClick={() => {
                setActive(index());
                toggle(option);
              }}
            >
              <span class="cms-multiselect-box" aria-hidden="true">
                <Icon icon={Check} size="sm" />
              </span>
              <span class="cms-option-label">{option.label}</span>
              <Show when={option.detail}>
                <span class="cms-option-detail">{option.detail}</span>
              </Show>
              <Show when={canMove(option)}>
                <span class="cms-multiselect-grip" aria-hidden="true" onPointerDown={(event) => startDrag(event, option)} onClick={(event) => event.stopPropagation()}>
                  <Icon icon={GripVertical} size="sm" />
                </span>
              </Show>
            </div>
          )}
        </For>
      </div>
      <Show when={props.reorder}>
        <p id={`${id}-how`} class="cms-sr-only">
          Space ticks or unticks. Alt and an arrow key moves a ticked one up or down.
        </p>
        <p class="cms-sr-only" aria-live="polite">
          {said()}
        </p>
      </Show>
    </div>
  );
}

/** The list box in a popover, opened from a button that says how many are chosen. */
export function MultiSelect(
  props: MultiSelectListProps & {
    /** The button's words; the count chosen follows them. */
    buttonLabel?: string;
    icon?: JSX.Element;
    trigger?: (trigger: TriggerProps) => JSX.Element;
    placement?: Placement;
  },
) {
  return (
    <Popover
      label={props.label}
      placement={props.placement ?? "bottom-start"}
      class="cms-multiselect-popover"
      trigger={(trigger) =>
        props.trigger ? (
          props.trigger(trigger)
        ) : (
          <Button variant="secondary" {...trigger}>
            {props.icon}
            {props.buttonLabel ?? props.label}
            <span class="cms-multiselect-count">{props.value.length}</span>
            <Icon icon={ChevronDown} size="sm" />
          </Button>
        )
      }
    >
      <MultiSelectList label={props.label} options={props.options} value={props.value} onChange={props.onChange} reorder={props.reorder} searchFrom={props.searchFrom} />
    </Popover>
  );
}
