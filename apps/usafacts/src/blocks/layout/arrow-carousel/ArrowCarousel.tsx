import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import Button from "../../../components/button/Button";
import { ArrowButton, useTrack } from "../track";

interface Cta {
  title?: string;
  url?: string;
  size?: string;
  fill?: boolean;
  color?: string;
  iconPosition?: string;
  iconName?: string;
  linkType?: string;
  downloadFileName?: string;
  openInNewWindow?: boolean;
}

export interface ArrowCarouselProps {
  buttonLocation?: string;
  arrowColor?: string;
  arrowSize?: string;
  arrowFill?: boolean;
  ctaButton1?: Cta;
  ctaButton2?: Cta;
  buttonColor?: string;
  hoverColor?: string;
  negativeMargin?: boolean;
  carouselTitle?: string;
  /** Set by a component that draws its own heading in the row with the arrows (Video Series). */
  heading?: JSX.Element;
  /** Set by a component whose slides carry their own padding (Video Series). */
  gapless?: boolean;
  children?: JSX.Element;
  id?: string;
  class?: string;
}

/**
 * Slides in a row that scrolls sideways (HOME-3): most of one on a phone, two from md, three from lg, each snapping into
 * place. The arrows step a page at a time from md up, beside up to two buttons. Its impression analytics aren't sent.
 */
export default function ArrowCarousel(props: ArrowCarouselProps) {
  const track = useTrack();
  const ctas = () => [props.ctaButton1, props.ctaButton2].filter((cta): cta is Cta => Boolean(cta?.title && cta.url));
  const arrowLook = () => (props.arrowColor ? undefined : props.buttonColor === "black" ? "black" : props.hoverColor === "black" ? "tertiary" : "secondary");
  const controls = () => (
    <div class="uf-carousel-controls" data-ctas={ctas().length > 0 ? "" : undefined}>
      {props.heading}
      <Show when={ctas().length > 0}>
        <div class="uf-carousel-ctas">
          <For each={ctas()}>{(cta) => <Button {...cta} fullWidth={false} />}</For>
        </div>
      </Show>
      <div class="uf-carousel-arrows">
        <ArrowButton direction="left" label="Previous slides" disabled={!track.canPrev()} onClick={() => track.step(-1)} look={arrowLook()} color={props.arrowColor} fill={props.arrowFill} size={props.arrowColor ? (props.arrowSize ?? "Large") : "large"} />
        <ArrowButton direction="right" label="Next slides" disabled={!track.canNext()} onClick={() => track.step(1)} look={arrowLook()} color={props.arrowColor} fill={props.arrowFill} size={props.arrowColor ? (props.arrowSize ?? "Large") : "large"} />
      </div>
    </div>
  );
  return (
    <div
      id={props.id}
      class={["uf-arrow-carousel", props.class]}
      data-gapless={props.gapless ? "" : undefined}
      data-overlap={props.negativeMargin ? "" : undefined}
      role="region"
      aria-roledescription="carousel"
      aria-label={props.carouselTitle?.trim() || "Carousel"}
    >
      <Show when={props.buttonLocation === "top"}>{controls()}</Show>
      <div class="uf-carousel-track" ref={track.ref}>
        {props.children}
      </div>
      <Show when={props.buttonLocation !== "top"}>{controls()}</Show>
    </div>
  );
}
