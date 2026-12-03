import type { JSX } from "@solidjs/web";
import { For, Show, createEffect, createSignal, omit } from "solid-js";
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

export interface CommitInputProps extends Omit<InputProps, "value" | "onChange" | "onInput" | "onBlur"> {
  value: string;
  /** Called with the text when the user is done with it: on Enter, Tab or leaving the box. */
  onCommit: (value: string) => void;
}

/**
 * A text box whose value is taken when the user finishes, not on every keystroke: for values that are only
 * meaningful whole (a color, a CSS value). What is being typed is kept here, so nothing else can overwrite it.
 */
export function CommitInput(props: CommitInputProps) {
  const [draft, setDraft] = createSignal<string>();
  const rest = omit(props, "value", "onCommit");
  return (
    <Input
      {...rest}
      value={draft() ?? props.value}
      onInput={(event) => setDraft(event.currentTarget.value)}
      onChange={(event) => {
        const typed = event.currentTarget.value;
        setDraft(undefined);
        props.onCommit(typed);
      }}
      onBlur={() => setDraft(undefined)}
    />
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

export interface LineTextareaProps extends Omit<TextareaProps, "rows" | "value" | "onInput"> {
  value: string;
  onInput: (value: string) => void;
}

const sizesItself = () => typeof CSS !== "undefined" && CSS.supports("field-sizing", "content");
const fit = (box: HTMLTextAreaElement) => {
  if (sizesItself()) return;
  box.style.blockSize = "auto";
  box.style.blockSize = `${box.scrollHeight + box.offsetHeight - box.clientHeight}px`;
};

/**
 * One line of text, in a box that wraps it and grows with it, so a long value is read whole (SMALL-18). Enter adds
 * nothing, and a pasted line break becomes a space: the value stays one line.
 */
export function LineTextarea(props: LineTextareaProps) {
  const rest = omit(props, "value", "onInput", "class");
  let box: HTMLTextAreaElement | undefined;
  createEffect(
    () => props.value,
    () => {
      if (box) fit(box);
    },
  );
  return (
    <Textarea
      {...rest}
      ref={(element) => {
        box = element;
        queueMicrotask(() => fit(element));
      }}
      class={["cms-textarea-line", props.class]}
      rows="1"
      value={props.value}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.preventDefault();
      }}
      onInput={(event) => {
        const element = event.currentTarget;
        const line = element.value.replace(/[^\S\r\n]*[\r\n]+[^\S\r\n]*/g, " ");
        if (line !== element.value) {
          const at = Math.max(0, (element.selectionStart ?? line.length) - (element.value.length - line.length));
          element.value = line;
          element.setSelectionRange(at, at);
        }
        fit(element);
        props.onInput(line);
      }}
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
