import type { JSX } from "@solidjs/web";
import { ArrowButton, useTrack } from "../track";

/**
 * Slides in a row (HOME-3), centred on the grid's middle columns from lg up, faded at either edge, with an arrow over
 * each side from lg up while there is more that way.
 */
export default function Carousel(props: { centerColumns?: string; children?: JSX.Element; id?: string; class?: string }) {
  const track = useTrack();
  const columns = () => {
    const value = Number.parseInt(props.centerColumns ?? "", 10);
    return value >= 1 && value <= 12 ? String(value) : undefined;
  };
  return (
    <div id={props.id} class={["uf-carousel", props.class]} role="region" aria-roledescription="carousel" aria-label="Carousel">
      <div class="uf-carousel-track" ref={track.ref} data-center={columns()} style={columns() ? { "--center-cols": columns() } : undefined}>
        {props.children}
      </div>
      <span class="uf-carousel-fade" data-side="left" data-shown={track.canPrev() ? "" : undefined} aria-hidden="true" />
      <span class="uf-carousel-fade" data-side="right" data-shown={track.canNext() ? "" : undefined} aria-hidden="true" />
      <ArrowButton class="uf-carousel-side" direction="left" label="Previous slide" look="highlight" disabled={!track.canPrev()} onClick={() => track.step(-1)} />
      <ArrowButton class="uf-carousel-side" direction="right" label="Next slide" look="highlight" disabled={!track.canNext()} onClick={() => track.step(1)} />
    </div>
  );
}
