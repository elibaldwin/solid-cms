import type { JSX } from "@solidjs/web";
import { Match, Switch } from "solid-js";

/**
 * A plain container: one element of the kind chosen, with whatever is put in it, stacked with a gap; with a link, the
 * whole box is the link. Its look is all in the style editor.
 */
export default function Box(props: { element?: string; to?: { href: string | null }; children: JSX.Element; class?: string; id?: string }) {
  return (
    <Switch fallback={<div id={props.id} class={["cms-box", props.class]}>{props.children}</div>}>
      <Match when={props.to?.href}>
        <a id={props.id} class={["cms-box", props.class]} href={props.to!.href!}>
          {props.children}
        </a>
      </Match>
      <Match when={props.element === "section"}>
        <section id={props.id} class={["cms-box", props.class]}>{props.children}</section>
      </Match>
      <Match when={props.element === "article"}>
        <article id={props.id} class={["cms-box", props.class]}>{props.children}</article>
      </Match>
      <Match when={props.element === "aside"}>
        <aside id={props.id} class={["cms-box", props.class]}>{props.children}</aside>
      </Match>
      <Match when={props.element === "header"}>
        <header id={props.id} class={["cms-box", props.class]}>{props.children}</header>
      </Match>
      <Match when={props.element === "footer"}>
        <footer id={props.id} class={["cms-box", props.class]}>{props.children}</footer>
      </Match>
      <Match when={props.element === "nav"}>
        <nav id={props.id} class={["cms-box", props.class]}>{props.children}</nav>
      </Match>
    </Switch>
  );
}
