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

/** The icons the content's buttons name, drawn in the current color. */
export function ButtonIcon(props: { name?: string }) {
  const paths: Readonly<Record<string, string>> = {
    external: "M9 3h4v4 M13 3 7 9 M11 9.5V13H3V5h3.5",
    "open-external": "M9 3h4v4 M13 3 7 9 M11 9.5V13H3V5h3.5",
    download: "M8 2v8 M4.5 6.5 8 10l3.5-3.5 M3 13h10",
    "arrow-right": "M2 8h11M9 4l4 4-4 4",
    "arrow-right-full": "M2 8h11M9 4l4 4-4 4",
    "arrow-down-full": "M8 2v11M4 9l4 4 4-4",
    "arrow-up-full": "M8 14V3M4 7l4-4 4 4",
    search: "M7 12A5 5 0 1 0 7 2a5 5 0 0 0 0 10z M10.5 10.5 14 14",
  };
  return (
    <svg class="uf-btn-icon" viewBox="0 0 16 16" aria-hidden="true">
      <path d={paths[props.name ?? ""] ?? paths["arrow-right"]} fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  );
}

/** Whether a button's icon is one drawn here. */
export const knownIcon = (name: string | undefined) => ["external", "open-external", "download", "arrow-right", "arrow-right-full", "arrow-down-full", "arrow-up-full", "search"].includes(name ?? "");
