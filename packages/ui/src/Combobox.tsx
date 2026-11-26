import { For, Show, createMemo, createSignal, createUniqueId, onCleanup } from "solid-js";
import { Check, ChevronDown } from "lucide";
import { ColorSwatch } from "./Color";
import { useField } from "./Field";
import { follow } from "./floating";
import { Icon, type IconNode } from "./Icon";

export interface ComboboxOption {
  value: string;
  label: string;
  /** A muted note after the label: a type, a raw value. */
  detail?: string | undefined;
  icon?: IconNode;
  /** A picture before the label (an icon of the site's set), by its address: drawn in the text's color, as its shape. */
  picture?: string | undefined;
  /** A color to preview before the label; with `swatchDark`, both scheme values. */
  swatch?: string | undefined;
  swatchDark?: string | undefined;
  disabled?: boolean;
}

/**
 * A text box that filters a list of options. Type to narrow it, move with the arrow keys, Enter to choose.
 * With `allowCustom`, text that matches no option can be entered as the value.
 */
export function Combobox(props: {
  value: string | undefined;
  onChange: (value: string, option: ComboboxOption | undefined) => void;
  options: readonly ComboboxOption[];
  /** The accessible name, unless a Field around it provides one. */
  label?: string;
  placeholder?: string;
  allowCustom?: boolean;
  /** Called as the text changes, for lists searched on a server. The caller then passes the new options. */
  onQuery?: (query: string) => void;
  /** True while a server search is running. */
  loading?: boolean;
  emptyText?: string;
  invalid?: boolean;
  disabled?: boolean;
  size?: "sm" | "md";
  id?: string;
  class?: string;
}) {
  const field = useField();
  const id = createUniqueId();
  const [open, setOpen] = createSignal(false);
  // The typed text while the list is open. Undefined means the box shows the chosen option's label.
  const [query, setQuery] = createSignal<string | undefined>();
  const [active, setActive] = createSignal(0);
  let wrap: HTMLSpanElement | undefined;
  let input: HTMLInputElement | undefined;
  let list: HTMLDivElement | undefined;
  let stop: (() => void) | undefined;

  const chosen = () => props.options.find((option) => option.value === props.value);
  const text = () => query() ?? chosen()?.label ?? props.value ?? "";
  const filtered = (text: string | undefined) => {
    const typed = text?.trim().toLowerCase();
    // A server-searched list arrives already filtered.
    if (!typed || props.onQuery) return props.options;
    return props.options.filter((option) => option.label.toLowerCase().includes(typed) || option.value.toLowerCase().includes(typed));
  };
  const matches = createMemo(() => filtered(query()));

  const show = () => {
    if (open() || props.disabled || !list || !wrap) return;
    list.showPopover();
    stop = follow(wrap, list, { matchWidth: true });
    setActive(Math.max(0, matches().findIndex((option) => option.value === props.value)));
    setOpen(true);
  };
  const hide = () => {
    stop?.();
    stop = undefined;
    if (list?.matches(":popover-open")) list.hidePopover();
    setOpen(false);
    setQuery(undefined);
  };
  const choose = (option: ComboboxOption | undefined) => {
    if (option && !option.disabled) props.onChange(option.value, option);
    else if (!option && props.allowCustom && query() !== undefined) props.onChange(query()!.trim(), undefined);
    hide();
  };
  const move = (by: number) => {
    const count = matches().length;
    if (count === 0) return;
    const next = (active() + by + count) % count;
    setActive(next);
    list?.querySelectorAll<HTMLElement>('[role="option"]')[next]?.scrollIntoView({ block: "nearest" });
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open()) show();
      else move(event.key === "ArrowDown" ? 1 : -1);
    } else if (event.key === "Enter") {
      if (!open()) return;
      event.preventDefault();
      choose(matches()[active()]);
    } else if (event.key === "Escape" && open()) {
      event.preventDefault();
      event.stopPropagation();
      hide();
    }
  };
  onCleanup(() => stop?.());

  return (
    <span ref={wrap} class={["cms-input", "cms-combobox", props.class]} data-size={props.size} data-disabled={props.disabled ? "" : undefined}>
      <Show when={chosen()?.swatch && query() === undefined ? chosen() : undefined}>{(option) => <ColorSwatch color={option().swatch} dark={option().swatchDark} />}</Show>
      <input
        ref={input}
        class="cms-input-el"
        type="text"
        role="combobox"
        autocomplete="off"
        spellcheck="false"
        id={field.id(props.id)}
        aria-label={props.label}
        aria-describedby={field.describedBy(undefined)}
        aria-invalid={field.invalid(props.invalid)}
        aria-expanded={open() ? "true" : "false"}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={open() && matches()[active()] ? `${id}-option-${active()}` : undefined}
        placeholder={props.placeholder}
        disabled={props.disabled}
        value={text()}
        onInput={(event) => {
          const typed = event.currentTarget.value;
          setQuery(typed);
          // An option typed out in full is the one Enter takes, even when longer names contain it.
          setActive(Math.max(0, filtered(typed).findIndex((option) => option.label.toLowerCase() === typed.trim().toLowerCase())));
          props.onQuery?.(event.currentTarget.value);
          show();
        }}
        // The current choice is selected on entry, so typing replaces it rather than adding to it.
        onFocus={(event) => event.currentTarget.select()}
        onClick={show}
        onKeyDown={onKeyDown}
        onBlur={() => {
          if (!open()) return;
          // Leaving the box keeps typed text as a custom value where that is allowed, and otherwise drops it.
          const typed = query();
          if (props.allowCustom && typed?.trim()) choose(matches().find((option) => option.label === typed));
          else hide();
        }}
      />
      <Icon icon={ChevronDown} size="sm" class="cms-select-chevron" />
      <div ref={list} id={`${id}-list`} popover="manual" role="listbox" aria-label={props.label ?? field.label() ?? "Options"} class="cms-listbox cms-ui">
        <Show when={open()}>
          <For
            each={matches()}
            fallback={
              <div class="cms-listbox-empty" role="presentation">
                {props.loading ? "Searching…" : (props.emptyText ?? (props.allowCustom && query() ? `Press Enter to use “${query()}”` : "No matches"))}
              </div>
            }
          >
            {(option, index) => (
              <div
                role="option"
                id={`${id}-option-${index()}`}
                class="cms-option"
                aria-selected={option.value === props.value ? "true" : "false"}
                aria-disabled={option.disabled ? "true" : undefined}
                data-active={active() === index() ? "" : undefined}
                // Keep focus in the text box: a press here must not blur it.
                onPointerDown={(event) => event.preventDefault()}
                onPointerMove={() => setActive(index())}
                onClick={() => choose(option)}
              >
                <Show when={option.swatch}>
                  <ColorSwatch color={option.swatch} dark={option.swatchDark} />
                </Show>
                <Show when={option.icon}>{(icon) => <Icon icon={icon()} />}</Show>
                <Show when={option.picture}>{(picture) => <span class="cms-option-picture" style={{ "mask-image": `url("${picture()}")`, "-webkit-mask-image": `url("${picture()}")` }} aria-hidden="true" />}</Show>
                <span class="cms-option-label">{option.label}</span>
                <Show when={option.detail}>
                  <span class="cms-option-detail">{option.detail}</span>
                </Show>
                <Show when={option.value === props.value}>
                  <Icon icon={Check} size="sm" class="cms-option-check" />
                </Show>
              </div>
            )}
          </For>
        </Show>
      </div>
    </span>
  );
}
