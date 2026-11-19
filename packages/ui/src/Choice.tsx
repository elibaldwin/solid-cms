import type { JSX } from "@solidjs/web";
import { For, Show, createEffect, omit } from "solid-js";
import { Check, Minus } from "lucide";
import { useField } from "./Field";
import { Icon, type IconNode } from "./Icon";
import { tooltip } from "./Tooltip";

export interface CheckboxProps extends Omit<JSX.InputHTMLAttributes<HTMLInputElement>, "type"> {
  /** Neither on nor off: some of what it covers is on. */
  indeterminate?: boolean;
  invalid?: boolean;
}

/** A checkbox. Children become its label; without them, pass aria-label or put it in a Field. */
export function Checkbox(props: CheckboxProps) {
  const field = useField();
  const rest = omit(props, "indeterminate", "invalid", "class", "children", "id", "aria-describedby");
  // Indeterminate is a property only; there is no attribute for it.
  let input: HTMLInputElement | undefined;
  createEffect(
    () => !!props.indeterminate,
    (indeterminate) => {
      if (input) input.indeterminate = indeterminate;
    },
  );
  return (
    <label class={["cms-checkbox", props.class]} data-disabled={props.disabled ? "" : undefined}>
      <input
        ref={input}
        type="checkbox"
        class="cms-checkbox-el"
        id={field.id(props.id)}
        aria-describedby={field.describedBy(props["aria-describedby"])}
        aria-invalid={field.invalid(props.invalid)}
        {...rest}
      />
      <span class="cms-checkbox-box" aria-hidden="true">
        <Icon icon={props.indeterminate ? Minus : Check} size="sm" />
      </span>
      {props.children}
    </label>
  );
}

export interface ToggleProps extends Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, "onChange"> {
  checked: boolean;
  onChange: (checked: boolean) => void;
}

/** An on/off switch that takes effect immediately. Name it with aria-label or a Field. */
export function Toggle(props: ToggleProps) {
  const field = useField();
  const rest = omit(props, "checked", "onChange", "class", "id", "aria-describedby", "children");
  return (
    <button
      type="button"
      role="switch"
      class={["cms-toggle", props.class]}
      id={field.id(props.id)}
      aria-describedby={field.describedBy(props["aria-describedby"])}
      aria-checked={props.checked ? "true" : "false"}
      onClick={() => props.onChange(!props.checked)}
      {...rest}
    >
      <span class="cms-toggle-thumb" aria-hidden="true" />
    </button>
  );
}

export interface SliderProps extends Omit<JSX.InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "min" | "max"> {
  value: number;
  min?: number;
  max?: number;
}

export function Slider(props: SliderProps) {
  const field = useField();
  const rest = omit(props, "class", "id", "aria-describedby", "value", "min", "max", "style");
  const min = () => props.min ?? 0;
  const max = () => props.max ?? 100;
  const fill = () => `${max() === min() ? 0 : ((props.value - min()) / (max() - min())) * 100}%`;
  return (
    <input
      type="range"
      class={["cms-slider", props.class]}
      id={field.id(props.id)}
      aria-describedby={field.describedBy(props["aria-describedby"])}
      min={min()}
      max={max()}
      value={props.value}
      style={{ "--cms-slider-fill": fill(), ...(typeof props.style === "object" ? props.style : {}) }}
      {...rest}
    />
  );
}

export interface SegmentedOption<T extends string = string> {
  value: T;
  label: string;
  /** With an icon the label becomes the accessible name and a tooltip. */
  icon?: IconNode;
  disabled?: boolean;
}

/** One choice out of a few, all visible: a radio group drawn as joined buttons. Arrow keys move the choice. */
export function SegmentedControl<T extends string>(props: {
  value: T | undefined;
  onChange: (value: T) => void;
  options: readonly SegmentedOption<T>[];
  label: string;
  size?: "sm" | "md";
  /** Stretch to the container's width, with equal segments. */
  fill?: boolean;
  /** With no value chosen: the option that applies anyway (an inherited or computed one), marked quietly. */
  hint?: T | undefined;
  class?: string;
}) {
  let group: HTMLDivElement | undefined;
  const move = (event: KeyboardEvent, from: number) => {
    const enabled = props.options.map((option, index) => (option.disabled ? -1 : index)).filter((index) => index >= 0);
    const at = enabled.indexOf(from);
    const next =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? enabled[(at + 1) % enabled.length]
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? enabled[(at - 1 + enabled.length) % enabled.length]
          : event.key === "Home"
            ? enabled[0]
            : event.key === "End"
              ? enabled.at(-1)
              : undefined;
    if (next === undefined) return;
    event.preventDefault();
    props.onChange(props.options[next]!.value);
    (group?.children[next] as HTMLElement | undefined)?.focus();
  };
  // With nothing chosen yet, the first segment is the one Tab lands on.
  const tabbable = (option: SegmentedOption<T>, index: number) => (props.value === undefined ? index === 0 : option.value === props.value);
  return (
    <div ref={group} role="radiogroup" aria-label={props.label} class={["cms-segmented", props.class]} data-size={props.size} data-fill={props.fill ? "" : undefined}>
      <For each={props.options} keyed={(option) => option.value}>
        {(option, index) => (
          <button
            ref={tooltip(() => (option().icon ? option().label : undefined))}
            type="button"
            role="radio"
            class="cms-segment"
            aria-checked={option().value === props.value ? "true" : "false"}
            data-hint={props.value === undefined && option().value === props.hint ? "" : undefined}
            aria-label={option().icon ? option().label : undefined}
            tabindex={tabbable(option(), index()) ? 0 : -1}
            disabled={option().disabled}
            onClick={() => props.onChange(option().value)}
            onKeyDown={(event) => move(event, index())}
          >
            <Show when={option().icon} fallback={option().label}>
              {(icon) => <Icon icon={icon()} />}
            </Show>
          </button>
        )}
      </For>
    </div>
  );
}
