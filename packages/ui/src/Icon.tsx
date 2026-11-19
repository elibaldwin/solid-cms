import { createEffect } from "solid-js";

/** An icon as the `lucide` package ships it: a list of SVG child elements. */
export type IconNode = readonly (readonly [tag: string, attrs: Readonly<Record<string, string | number | undefined>>])[];

const SVG = "http://www.w3.org/2000/svg";

// Each icon's shapes are built once; every use after that is a clone, which is much cheaper in a tree of hundreds of rows.
const built = new WeakMap<IconNode, DocumentFragment>();

function shapes(icon: IconNode): Node {
  let fragment = built.get(icon);
  if (!fragment) {
    fragment = document.createDocumentFragment();
    for (const [tag, attrs] of icon) {
      const shape = document.createElementNS(SVG, tag);
      for (const [name, value] of Object.entries(attrs)) if (value !== undefined) shape.setAttribute(name, String(value));
      fragment.append(shape);
    }
    built.set(icon, fragment);
  }
  return fragment.cloneNode(true);
}

/** Draws an icon at the text color. Decorative unless it is given a label. */
export function Icon(props: { icon: IconNode; size?: "sm" | "md" | "lg"; label?: string; class?: string }) {
  let svg: SVGSVGElement | undefined;
  let drawn: IconNode | undefined;
  const draw = (icon: IconNode) => {
    if (!svg || drawn === icon) return;
    drawn = icon;
    svg.replaceChildren(shapes(icon));
  };
  createEffect(() => props.icon, draw);
  return (
    <svg
      ref={svg}
      class={["cms-icon", props.class]}
      data-size={props.size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-linecap="round"
      stroke-linejoin="round"
      role={props.label ? "img" : undefined}
      aria-label={props.label}
      aria-hidden={props.label ? undefined : "true"}
    />
  );
}
