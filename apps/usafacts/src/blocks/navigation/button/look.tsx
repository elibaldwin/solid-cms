import { Icon, hasIcon } from "../../../icons/Icon";
import { buttonIconName } from "../../../icons/set";

/** What a button looks like: its fill and color, or the older style a block may still carry. */
export interface ButtonLook {
  style?: string;
  fill?: boolean;
  color?: string;
  size?: string;
}

/** The older styles, each as it was drawn. They hold while the newer fill and color are at their defaults. */
const STYLES: Readonly<Record<string, string>> = {
  Primary: "primary",
  "Secondary on white": "outline",
  "Secondary on grey": "outline-on-grey",
  "Secondary on dark": "outline-on-dark",
  "Secondary on color": "outline-on-color",
};

const FILLED: Readonly<Record<string, string>> = {
  Default: "primary",
  "Light grey": "light-grey",
  "Dark grey": "dark-grey",
  Black: "black",
  "White on dark": "white",
  "White on brand": "white-on-brand",
  "Light grey on grey": "light-grey-on-grey",
};

/** Light grey has no outline: an outline of it is drawn filled, as on the live site. */
const OUTLINED: Readonly<Record<string, string>> = {
  Default: "outline",
  "Dark grey": "outline-dark-grey",
  Black: "outline-black",
  "White on dark": "outline-on-dark",
  "White on brand": "outline-on-color",
};

/** The look a button's `data-look` names in button.css. */
export function lookOf(look: ButtonLook): string {
  const color = look.color ?? "Default";
  const atDefaults = look.fill !== false && color === "Default";
  if (look.style && atDefaults && STYLES[look.style]) return STYLES[look.style]!;
  return (look.fill === false ? OUTLINED[color] : undefined) ?? FILLED[color] ?? "primary";
}

/** A button's stored icon, from the set at the button's size (ICON-4): nothing when the set has no icon by that name. */
export const buttonIcon = (name: string | undefined, size?: string) => buttonIconName(name, size, hasIcon);

/** The icon a button's content names, drawn from the set in the current color; a name the set lacks is only marked. */
export function ButtonIcon(props: { name?: string; size?: string }) {
  return <Icon name={buttonIcon(props.name, props.size) ?? props.name ?? ""} class="uf-btn-icon" />;
}
