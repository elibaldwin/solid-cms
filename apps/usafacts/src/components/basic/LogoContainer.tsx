import type { JSX } from "@solidjs/web";

/** A magenta band across the page, with a darker ribbon sweeping through it from md up, around its blocks. */
export default function LogoContainer(props: { children?: JSX.Element; id?: string; class?: string }) {
  return (
    <section id={props.id} class={["uf-logo-band", props.class]}>
      <div class="uf-logo-band-content">{props.children}</div>
    </section>
  );
}
