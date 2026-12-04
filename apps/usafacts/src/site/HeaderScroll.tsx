import type { JSX } from "@solidjs/web";
import { createSignal, onSettled } from "solid-js";

/**
 * The site's header as it scrolls (MATCH-8, appendix B's "Header on scroll", header-scroll-observer.tsx): scrolling down
 * past 80 px slides it away, inert while hidden; scrolling up brings it back. Its content is its children.
 */
export default function HeaderScroll(props: { part?: string; children: JSX.Element }): JSX.Element {
  const [hidden, setHidden] = createSignal(false);
  onSettled(() => {
    let last = window.scrollY;
    const scroll = () => {
      const y = window.scrollY;
      if (y > last + 5) {
        if (y > 80) setHidden(true);
      } else if (last - 5 > y) setHidden(false);
      last = y;
    };
    window.addEventListener("scroll", scroll, { passive: true });
    return () => window.removeEventListener("scroll", scroll);
  });
  return (
    <header class="uf-header" data-fid-part={props.part} data-hidden={hidden() ? "" : undefined} inert={hidden()}>
      {props.children}
    </header>
  );
}
