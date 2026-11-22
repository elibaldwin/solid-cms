import type { JSX } from "@solidjs/web";

/** A band of grey, or yellow, across the page with a wave in its lower part from md up, around its blocks. */
export default function WaveyContainer(props: { legacy?: unknown; children?: JSX.Element; id?: string; class?: string }) {
  const color = () => ((props.legacy as { color?: string } | undefined)?.color === "Yellow" ? "yellow" : "grey");
  return (
    <section id={props.id} class={["uf-wavey", props.class]} data-color={color()}>
      <div class="uf-wavey-content">{props.children}</div>
    </section>
  );
}
