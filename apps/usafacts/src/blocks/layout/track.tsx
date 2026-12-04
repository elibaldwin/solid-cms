import { createSignal, onSettled } from "solid-js";
import { lookOf } from "../../components/button/look";
import { Icon } from "../../icons/Icon";

/** Whether the reader asked for less motion: then nothing moves by itself, and scrolling jumps. */
const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * A row of slides that scrolls sideways, snapping to each, and the state its buttons need: whether it can go back or
 * on, and which slide is first in view. The slides are the track's children, so a carousel's blocks stay static HTML.
 */
export function useTrack(options: { loop?: boolean; find?: () => HTMLElement | undefined } = {}) {
  const [canPrev, setPrev] = createSignal(false);
  const [canNext, setNext] = createSignal(true);
  const [index, setIndex] = createSignal(0);
  const [count, setCount] = createSignal(0);
  let track: HTMLElement | undefined;
  const slides = () => (track ? (Array.from(track.children) as HTMLElement[]) : []);
  const update = () => {
    if (!track) return;
    const max = track.scrollWidth - track.clientWidth;
    setPrev(track.scrollLeft > 1);
    setNext(track.scrollLeft < max - 1);
    const all = slides();
    setCount(all.length);
    const start = track.getBoundingClientRect().left;
    const near = all.reduce((best, slide, at) => (Math.abs(slide.getBoundingClientRect().left - start) < Math.abs(all[best]!.getBoundingClientRect().left - start) ? at : best), 0);
    setIndex(near);
  };
  onSettled(() => {
    // A row that is static HTML the island is given (ISLAND-5) is found once it is in place.
    const element = (track ??= options.find?.());
    if (!element) return;
    update();
    element.addEventListener("scroll", update, { passive: true });
    const resized = new ResizeObserver(update);
    resized.observe(element);
    return () => {
      element.removeEventListener("scroll", update);
      resized.disconnect();
    };
  });
  const go = (at: number) => {
    const all = slides();
    if (!track || all.length === 0) return;
    const target = options.loop ? (at + all.length) % all.length : Math.min(Math.max(at, 0), all.length - 1);
    track.scrollTo({ left: all[target]!.offsetLeft - all[0]!.offsetLeft, behavior: reduced() ? "auto" : "smooth" });
  };
  /** As many whole slides on as are in view, from the first in view: the row moves by its width and a gap. */
  const turn = (direction: 1 | -1) => {
    const all = slides();
    if (!track || all.length < 2) return step(direction);
    const stride = all[1]!.offsetLeft - all[0]!.offsetLeft;
    const inView = Math.max(1, Math.round((track.clientWidth + stride - all[0]!.offsetWidth) / stride));
    go(index() + direction * inView);
  };
  /** A page on: as many slides as are in view. */
  const step = (direction: 1 | -1) => {
    if (!track) return;
    if (options.loop && direction === 1 && !canNext()) return go(0);
    if (options.loop && direction === -1 && !canPrev()) return go(slides().length - 1);
    track.scrollBy({ left: direction * track.clientWidth, behavior: reduced() ? "auto" : "smooth" });
  };
  return {
    ref: (element: HTMLElement) => {
      track = element;
    },
    canPrev,
    canNext,
    index,
    count,
    go,
    step,
    turn,
    reduced,
  };
}

/** An arrow, in the shared button looks when a color is chosen, else in the carousel's own. */
export function ArrowButton(props: { direction: "left" | "right" | "up" | "down"; label: string; disabled?: boolean; onClick: () => void; look?: string; color?: string; fill?: boolean; size?: string; class?: string }) {
  const look = () => (props.color ? lookOf({ color: props.color, fill: props.fill }) : (props.look ?? "secondary"));
  return (
    <button type="button" class={["uf-arrow", props.class]} data-look={look()} data-size={props.size === "Small" || props.size === "small" ? "small" : props.size === "medium" ? "medium" : "large"} data-direction={props.direction} aria-label={props.label} disabled={props.disabled} onClick={() => props.onClick()}>
      <Icon name="arrow-right-full" />
    </button>
  );
}
