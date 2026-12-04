import type { JSX } from "@solidjs/web";
import { For, createEffect, createSignal } from "solid-js";
import { ArrowButton, useTrack } from "../track";

/**
 * One slide at a time (HOME-3), moving on by itself every few seconds and back to the first after the last. It stops
 * while the reader points at it or is in it, and never moves by itself for a reader who asked for less motion. The
 * steps under it go to a slide.
 */
export default function AutoplayCarousel(props: { autoplayIntervalSeconds?: number; children?: JSX.Element; id?: string; class?: string }) {
  const track = useTrack({ loop: true });
  const [held, setHeld] = createSignal(false);
  const initial = () => (Array.isArray(props.children) ? props.children.length : 0);
  const steps = () => Array.from({ length: track.count() || initial() }, (_, at) => at);
  const seconds = () => (typeof props.autoplayIntervalSeconds === "number" && props.autoplayIntervalSeconds > 0 ? props.autoplayIntervalSeconds : 3);
  createEffect(seconds, (every) => {
    if (track.reduced()) return;
    const timer = setInterval(() => {
      if (!held() && track.count() > 1 && document.visibilityState === "visible") track.go(track.index() + 1);
    }, every * 1000);
    return () => clearInterval(timer);
  });
  return (
    <div
      id={props.id}
      class={["uf-autoplay-carousel", props.class]}
      role="region"
      aria-roledescription="carousel"
      aria-label="Carousel"
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocusIn={() => setHeld(true)}
      onFocusOut={() => setHeld(false)}
    >
      <div class="uf-autoplay-frame">
        <div class="uf-carousel-track" ref={track.ref}>
          {props.children}
        </div>
        <div class="uf-autoplay-arrows">
          <ArrowButton direction="left" label="Previous slide" look="black" onClick={() => track.step(-1)} />
          <ArrowButton direction="right" label="Next slide" look="black" onClick={() => track.step(1)} />
        </div>
      </div>
      <div class="uf-carousel-steps">
        <For each={steps()}>
          {(at) => <button type="button" class="uf-carousel-step" aria-label={`Go to slide ${at + 1}`} aria-current={track.index() === at ? "true" : undefined} onClick={() => track.go(at)} />}
        </For>
      </div>
    </div>
  );
}
