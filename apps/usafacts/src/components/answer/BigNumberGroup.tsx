import type { JSX } from "@solidjs/web";
import Sources, { uniqueSources } from "./Sources";

/** Big numbers side by side (two across from md, three from xl when there are more), and their sources. */
export default function BigNumberGroup(props: { sources?: unknown; children?: JSX.Element }) {
  return (
    <div class="uf-big-number-group">
      <div class="uf-big-number-grid">{props.children}</div>
      <Sources sources={uniqueSources(props.sources)} />
    </div>
  );
}
