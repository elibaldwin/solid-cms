import type { JSX } from "@solidjs/web";
import { Show, omit } from "solid-js";
import { ExternalLink } from "lucide";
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

export interface IconLinkProps extends Omit<JSX.AnchorHTMLAttributes<HTMLAnchorElement>, "children"> {
  /** Not given with `newTab`, which shows the new-tab icon. */
  icon?: IconNode;
  /** The accessible name, also shown as a tooltip. */
  label: string;
  variant?: ButtonVariant;
  size?: "sm" | "md";
  /** Opens in a new tab. Only a link that does shows the box-with-arrow icon (OPEN-2). */
  newTab?: boolean;
}

/** A link drawn as an IconButton, the same size, so the two sit in one row. */
export function IconLink(props: IconLinkProps) {
  const rest = omit(props, "icon", "label", "variant", "size", "class", "newTab", "ref");
  return (
    <a
      ref={[tooltip(() => props.label), (element) => typeof props.ref === "function" && props.ref(element)]}
      class={["cms-button", "cms-icon-button", props.class]}
      data-variant={props.variant ?? "ghost"}
      data-size={props.size}
      aria-label={props.label}
      target={props.newTab ? "_blank" : undefined}
      rel={props.newTab ? "noopener" : undefined}
      {...rest}
    >
      <Icon icon={props.newTab ? ExternalLink : (props.icon ?? ExternalLink)} />
    </a>
  );
}
