import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import { ArrowButton, useTrack } from "./track";

/** A grid line range as CSS takes it, or the live default. */
const span = (value: string | undefined) => (value && /^[\s\w/-]{1,24}$/.test(value) ? value.trim() : "3 / 11");

/**
 * One slide at a time (HOME-3), in the grid's middle columns from lg up, with arrows beside it and a dot for each slide
 * under it. On a phone the next slide peeks in, and the row is swiped.
 */
export default function DotCarousel(props: { columnSpan?: string; children?: JSX.Element; id?: string; class?: string }) {
  const track = useTrack();
  const initial = () => (Array.isArray(props.children) ? props.children.length : 0);
  const dots = () => Array.from({ length: track.count() || initial() }, (_, at) => at);
  return (
    <div id={props.id} class={["uf-dot-carousel", props.class]} role="region" aria-roledescription="carousel" aria-label="Carousel">
      <div class="uf-layout">
        <div class="uf-layout-grid">
          <div class="uf-dot-carousel-item" style={{ "--desktop-cols": span(props.columnSpan) }}>
            <ArrowButton class="uf-dot-carousel-arrow" direction="left" label="Previous slide" look="plain" disabled={!track.canPrev()} onClick={() => track.go(track.index() - 1)} />
            <div class="uf-carousel-track" ref={track.ref}>
              {props.children}
            </div>
            <ArrowButton class="uf-dot-carousel-arrow" direction="right" label="Next slide" look="plain" disabled={!track.canNext()} onClick={() => track.go(track.index() + 1)} />
          </div>
        </div>
      </div>
      <div class="uf-carousel-dots">
        <For each={dots()}>
          {(at) => <button type="button" class="uf-carousel-dot" aria-label={`Go to slide ${at + 1}`} aria-current={track.index() === at ? "true" : undefined} onClick={() => track.go(at)} />}
        </For>
      </div>
    </div>
  );
}
