import type { JSX } from "@solidjs/web";
import { onSettled } from "solid-js";

/**
 * A dropdown on a disclosure element (MATCH-8): an open one closes as live's do, on Escape (focus back on its summary)
 * and on a press outside it, which a details element does neither by itself. Opening and closing it by its summary
 * needs no script. Its summary and its menu are its children.
 */
export default function Dropdown(props: { class: string; from?: string; children: JSX.Element }): JSX.Element {
  let details: HTMLDetailsElement | undefined;
  onSettled(() => {
    const element = details;
    if (!element) return;
    const keydown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !element.open) return;
      element.open = false;
      element.querySelector("summary")?.focus();
    };
    const click = (event: MouseEvent) => {
      if (element.open && !element.contains(event.target as Node | null)) element.open = false;
    };
    document.addEventListener("keydown", keydown);
    document.addEventListener("click", click);
    return () => {
      document.removeEventListener("keydown", keydown);
      document.removeEventListener("click", click);
    };
  });
  return (
    <details ref={details} class={props.class} data-dismiss="" data-from={props.from}>
      {props.children}
    </details>
  );
}
