import { dynamic, type JSX } from "@solidjs/web";
import { omit } from "solid-js";

interface Position {
  row?: string;
  col?: string;
}

/** A grid line range as CSS takes it ("3 / 11", "span 2", "1 / -1"), or nothing when it is anything else. */
const lines = (value: string | undefined) => (value && /^[\s\w/-]{1,24}$/.test(value) ? value.trim() : undefined);

export type GridItemProps = JSX.HTMLAttributes<HTMLElement> & {
  mobile?: Position;
  tablet?: Position;
  desktop?: Position;
  as?: "div" | "section" | "aside" | "nav";
};

/**
 * A place on the layout grid (GRID-1), as live's GridItem: the columns, and rows, it takes on a phone, a tablet and a
 * desktop. Full width when a size says nothing; items without rows flow one after another.
 */
export function GridItem(props: GridItemProps) {
  const rest = omit(props, "mobile", "tablet", "desktop", "as", "class", "style", "children");
  const Tag = dynamic(() => props.as ?? "div");
  const style = () => {
    const out: Record<string, string> = typeof props.style === "object" && props.style ? { ...(props.style as Record<string, string>) } : {};
    for (const [size, position] of [["mobile", props.mobile], ["tablet", props.tablet], ["desktop", props.desktop]] as const) {
      const col = lines(position?.col);
      const row = lines(position?.row);
      if (col) out[`--${size}-cols`] = col;
      if (row) out[`--${size}-rows`] = row;
    }
    return Object.keys(out).length > 0 ? out : undefined;
  };
  return (
    <Tag {...rest} class={["uf-grid-item", props.class]} style={style()}>
      {props.children}
    </Tag>
  );
}

/** The GridItem block. */
export default function GridItemBlock(props: { mobile?: Position; tablet?: Position; desktop?: Position; as?: string; children?: JSX.Element; id?: string; class?: string }) {
  return (
    <GridItem id={props.id} class={props.class} mobile={props.mobile} tablet={props.tablet} desktop={props.desktop} as={props.as === "section" ? "section" : "div"}>
      {props.children}
    </GridItem>
  );
}
