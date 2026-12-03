import type { JSX } from "@solidjs/web";
import { Show, createContext, createUniqueId, useContext } from "solid-js";

interface FieldState {
  id: string;
  /** The label's text, when it is plain text. */
  label: () => string | undefined;
  describedBy: () => string | undefined;
  invalid: () => boolean;
}
const FieldContext = createContext<FieldState | null>(null);

/** What a control reads from the Field around it, if there is one: its id, description and validity. */
export function useField() {
  const field = useContext(FieldContext);
  // An attribute a caller passes may also be `false`, JSX's way of saying "leave it off".
  const text = (own: string | boolean | undefined) => (typeof own === "string" ? own : undefined);
  return {
    label: () => field?.label(),
    id: (own: string | boolean | undefined) => text(own) ?? field?.id,
    describedBy: (own: string | boolean | undefined) => text(own) ?? field?.describedBy(),
    invalid: (own: boolean | undefined) => ((own ?? field?.invalid()) ? ("true" as const) : undefined),
  };
}

/**
 * A label, a control, and what is said about it: help text, and the validation error when there is one.
 * The control inside picks up the label and descriptions by itself.
 */
export function Field(props: {
  label: JSX.Element;
  help?: string | undefined;
  /** What is wrong, in words; it may hold a link, as to the entry that already has a value (UNIQUE-1). */
  error?: JSX.Element | undefined;
  required?: boolean | undefined;
  /**
   * "inline" puts the label beside the control, for dense property panels. "check" is for a checkbox or switch: the
   * control, then its label, with what is said about it under the label.
   */
  layout?: "stack" | "inline" | "check";
  class?: string;
  children: JSX.Element;
}) {
  const id = createUniqueId();
  const describedBy = () => [props.error ? `${id}-error` : "", props.help ? `${id}-help` : ""].filter(Boolean).join(" ") || undefined;
  return (
    <FieldContext value={{ id, describedBy, invalid: () => !!props.error, label: () => (typeof props.label === "string" ? props.label : undefined) }}>
      <div class={["cms-field", props.class]} data-layout={props.layout ?? "stack"} data-invalid={props.error ? "" : undefined}>
        {/* The required mark is drawn by the stylesheet, so the label's text stays exactly the field's name. */}
        <label class="cms-field-label" for={id} data-required={props.required ? "" : undefined}>
          {props.label}
        </label>
        <div class="cms-field-control">{props.children}</div>
        <Show when={props.error}>
          <p class="cms-field-error" id={`${id}-error`} role="note">
            {props.error}
          </p>
        </Show>
        <Show when={props.help}>
          <p class="cms-field-help" id={`${id}-help`}>
            {props.help}
          </p>
        </Show>
      </div>
    </FieldContext>
  );
}
