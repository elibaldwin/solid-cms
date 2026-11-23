import type { JSX } from "@solidjs/web";

/**
 * Where the live site waits for a symbol to load: it shows a grey box of the stored size until the symbol arrives.
 * Here the symbol is in the page's HTML already, so only its blocks are drawn.
 */
export default function SymbolSkeleton(props: { children?: JSX.Element; id?: string; class?: string }) {
  return (
    <div id={props.id} class={["uf-symbol", props.class]}>
      {props.children}
    </div>
  );
}
