import type { JSX } from "@solidjs/web";
import { Show, omit } from "solid-js";
import { Icon, type IconNode } from "./Icon";
import { tooltip } from "./Tooltip";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

export interface ButtonProps extends JSX.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: "sm" | "md";
  icon?: IconNode;
  iconEnd?: IconNode;
  /** Makes it a toggle button and says whether it is on. */
  pressed?: boolean;
  /** Shows a spinner in place of the icon and blocks clicks. */
  loading?: boolean;
}

const pressedState = (pressed: boolean | undefined) => (pressed === undefined ? undefined : pressed ? "true" : "false");

export function Button(props: ButtonProps) {
  const rest = omit(props, "variant", "size", "icon", "iconEnd", "pressed", "loading", "class", "children", "type", "disabled");
  return (
    <button
      type={props.type ?? "button"}
      class={["cms-button", props.class]}
      data-variant={props.variant ?? "secondary"}
      data-size={props.size}
      aria-pressed={pressedState(props.pressed)}
      aria-busy={props.loading ? "true" : undefined}
      disabled={props.disabled || props.loading}
      {...rest}
    >
      <Show when={props.loading} fallback={<Show when={props.icon}>{(icon) => <Icon icon={icon()} />}</Show>}>
        <span class="cms-spinner" aria-hidden="true" />
      </Show>
      {props.children}
      <Show when={props.iconEnd}>{(icon) => <Icon icon={icon()} />}</Show>
    </button>
  );
}

export interface IconButtonProps extends Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  icon: IconNode;
  /** The accessible name, also shown as a tooltip. */
  label: string;
  variant?: ButtonVariant;
  size?: "sm" | "md";
  pressed?: boolean;
  /** A shortcut to show beside the label in the tooltip. */
  shortcut?: string;
}

/** A square button with only an icon. Its label names it for assistive tech and appears as a tooltip. */
export function IconButton(props: IconButtonProps) {
  const rest = omit(props, "icon", "label", "variant", "size", "pressed", "class", "type", "shortcut", "ref");
  return (
    <button
      ref={[tooltip(() => props.label, { shortcut: () => props.shortcut }), (element) => typeof props.ref === "function" && props.ref(element)]}
      type={props.type ?? "button"}
      class={["cms-button", "cms-icon-button", props.class]}
      data-variant={props.variant ?? "ghost"}
      data-size={props.size}
      aria-label={props.label}
      aria-pressed={pressedState(props.pressed)}
      {...rest}
    >
      <Icon icon={props.icon} />
    </button>
  );
}
