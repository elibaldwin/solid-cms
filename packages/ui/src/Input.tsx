import type { JSX } from "@solidjs/web";
import { For, Show, omit } from "solid-js";
import { ChevronDown } from "lucide";
import { useField } from "./Field";
import { Icon } from "./Icon";

export interface InputProps extends JSX.InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
  size?: "sm" | "md";
  /** Content inside the control, before and after the text: an icon, a unit, a button. */
  leading?: JSX.Element;
  trailing?: JSX.Element;
}

export function Input(props: InputProps) {
  const field = useField();
  const rest = omit(props, "invalid", "size", "leading", "trailing", "class", "id", "aria-describedby");
  return (
    <span class={["cms-input", props.class]} data-size={props.size} data-disabled={props.disabled ? "" : undefined}>
      {props.leading}
      <input
        class="cms-input-el"
        id={field.id(props.id)}
        aria-describedby={field.describedBy(props["aria-describedby"])}
        aria-invalid={field.invalid(props.invalid)}
        {...rest}
      />
      {props.trailing}
    </span>
  );
}

export interface TextareaProps extends JSX.TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}

export function Textarea(props: TextareaProps) {
  const field = useField();
  const rest = omit(props, "invalid", "class", "id", "aria-describedby");
  return (
    <textarea
      class={["cms-textarea", props.class]}
      id={field.id(props.id)}
      aria-describedby={field.describedBy(props["aria-describedby"])}
      aria-invalid={field.invalid(props.invalid)}
      {...rest}
    />
  );
}

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends JSX.SelectHTMLAttributes<HTMLSelectElement> {
  invalid?: boolean;
  size?: "sm" | "md";
  /** The choices. Leave out to pass <option> children instead. */
  options?: readonly SelectOption[];
}

/** The platform's own select, styled. It keeps native keyboard behavior, type-ahead and mobile pickers. */
export function Select(props: SelectProps) {
  const field = useField();
  const rest = omit(props, "invalid", "size", "options", "class", "id", "aria-describedby", "children");
  return (
    <span class={["cms-select", props.class]} data-size={props.size} data-disabled={props.disabled ? "" : undefined}>
      <select
        class="cms-select-el"
        id={field.id(props.id)}
        aria-describedby={field.describedBy(props["aria-describedby"])}
        aria-invalid={field.invalid(props.invalid)}
        {...rest}
      >
        <Show when={props.options} fallback={props.children}>
          {(options) => (
            <For each={options()} keyed={(option) => option.value}>
              {(option) => (
                <option value={option().value} disabled={option().disabled}>
                  {option().label}
                </option>
              )}
            </For>
          )}
        </Show>
      </select>
      <Icon icon={ChevronDown} size="sm" class="cms-select-chevron" />
    </span>
  );
}
