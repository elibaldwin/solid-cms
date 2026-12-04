import type { JSX } from "@solidjs/web";
import { createSignal, onSettled } from "solid-js";

/**
 * As live's VizBannerHeaderTracker: while a grey viz banner shows, the header takes its grey (data-viz-away says it has gone
 * by). Going down, the banner counts once 150 px of it is in view; going up, from 150 px before it is.
 */
function followVizBanner(banner: HTMLElement, setAway: (away: boolean) => void): () => void {
  const margin = 150;
  let last = window.scrollY;
  let down = true;
  const scroll = () => {
    const moved = window.scrollY - last;
    if (Math.abs(moved) > 1) down = moved > 0;
    last = window.scrollY;
    const box = banner.getBoundingClientRect();
    const view = window.innerHeight;
    setAway(!(down ? box.top < view - margin && box.bottom > margin : box.top < view + margin && box.bottom > -margin));
  };
  const start = banner.getBoundingClientRect();
  setAway(!(start.top < window.innerHeight && start.bottom > 0));
  window.addEventListener("scroll", scroll, { passive: true });
  return () => window.removeEventListener("scroll", scroll);
}

/**
 * The site's header as it scrolls (MATCH-8, appendix B's "Header on scroll", header-scroll-observer.tsx): scrolling down
 * past 80 px slides it away, inert while hidden; scrolling up brings it back. On a page with a grey viz banner it is grey
 * while the banner shows. Its content is its children.
 */
export default function HeaderScroll(props: { part?: string; children: JSX.Element }): JSX.Element {
  const [hidden, setHidden] = createSignal(false);
  const [vizAway, setVizAway] = createSignal(false);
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
    const banner = document.querySelector<HTMLElement>(".uf-viz-banner[data-grey]");
    const unfollow = banner ? followVizBanner(banner, setVizAway) : undefined;
    return () => {
      window.removeEventListener("scroll", scroll);
      unfollow?.();
    };
  });
  return (
    <header class="uf-header" data-fid-part={props.part} data-hidden={hidden() ? "" : undefined} data-viz-away={vizAway() ? "" : undefined} inert={hidden()}>
      {props.children}
    </header>
  );
}
