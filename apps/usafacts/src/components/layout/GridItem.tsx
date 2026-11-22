import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";

interface Position {
  row?: string;
  col?: string;
}

/** A grid line range as CSS takes it ("3 / 11", "span 2", "1 / -1"), or nothing when it is anything else. */
const lines = (value: string | undefined) => (value && /^[\s\w/-]{1,24}$/.test(value) ? value.trim() : undefined);

/**
 * A place on the layout grid (HOME-3): the columns, and rows, it takes on a phone, a tablet and a desktop, as the
 * block stores them. Full width when a size says nothing; items without rows flow one after another.
 */
export default function GridItem(props: { mobile?: Position; tablet?: Position; desktop?: Position; as?: string; children?: JSX.Element; id?: string; class?: string }) {
  const style = () => {
    const out: Record<string, string> = {};
    for (const [size, position] of [["mobile", props.mobile], ["tablet", props.tablet], ["desktop", props.desktop]] as const) {
      const col = lines(position?.col);
      const row = lines(position?.row);
      if (col) out[`--${size}-cols`] = col;
      if (row) out[`--${size}-rows`] = row;
    }
    return Object.keys(out).length > 0 ? out : undefined;
  };
  return (
    <Show
      when={props.as === "section"}
      fallback={
        <div id={props.id} class={["uf-grid-item", props.class]} style={style()}>
          {props.children}
        </div>
      }
    >
      <section id={props.id} class={["uf-grid-item", props.class]} style={style()}>
        {props.children}
      </section>
    </Show>
  );
}
