import { publicHref } from "../../links";
import { For, Show, createEffect, createSignal, onSettled } from "solid-js";

interface Headline {
  line1Prefix?: string;
  line1Highlight?: string;
  line1Suffix?: string;
  line2Prefix?: string;
  line2Highlight?: string;
  line2Suffix?: string;
  highlightColor?: string;
  ctaUrl?: string;
}

interface Slide extends Headline {
  brand?: boolean;
}

const SHOWN_MS = 3000;
const COLORS = new Set(["yellow", "blue", "green", "lavender", "olive"]);
/** The brand's own line, after each group of topics. */
const BRAND: Slide = { line1Highlight: "Free, unbiased, public data", line2Prefix: "for", line2Highlight: "everyone", brand: true };

/** Each group of three topics in order, the brand's line after each. A group without three full headlines is left out. */
const sequence = (groups: { headlines?: Headline[] }[] | undefined): Slide[] =>
  (groups ?? []).flatMap((group) => {
    const headlines = group.headlines ?? [];
    return headlines.length === 3 && headlines.every((each) => each.line1Highlight && each.line2Highlight) ? [...headlines, BRAND] : [];
  });

function Line(props: { prefix?: string; highlight?: string; suffix?: string; color?: string }) {
  return (
    <span class="uf-headline-line">
      <Show when={props.prefix?.trim()}>
        <span>{props.prefix}</span>
      </Show>
      <mark data-color={props.color}>{props.highlight}</mark>
      <Show when={props.suffix?.trim()}>
        <span>{props.suffix}</span>
      </Show>
    </span>
  );
}

/**
 * The home page's rotating headline (HOME-1): a topic in two highlighted lines every few seconds, with "Explore"
 * under it, and the brand's own line after each group of three. It can be paused, and stepped through while paused;
 * it doesn't move by itself for a reader who asked for less motion, or while the reader is on its button. The brand
 * line's "Explore" opens site search, which isn't built (QUIET-3). The groups come in their stored order, where the
 * live site shuffles them.
 */
export default function AnimatedHeadlineRotation(props: { groups?: { headlines?: Headline[] }[]; id?: string; class?: string }) {
  const slides = () => sequence(props.groups);
  const [shown, setShown] = createSignal(0);
  const [paused, setPaused] = createSignal(false);
  const [held, setHeld] = createSignal(false);
  const step = (by: 1 | -1) => setShown((at) => (at + by + slides().length) % Math.max(slides().length, 1));
  onSettled(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) setPaused(true);
  });
  createEffect(
    () => [shown(), paused() || held(), slides().length] as const,
    ([, still, count]) => {
      if (still || count < 2) return;
      const timer = setTimeout(() => step(1), SHOWN_MS);
      return () => clearTimeout(timer);
    },
  );
  const color = (slide: Slide) => (slide.brand ? "brand" : COLORS.has(slide.highlightColor ?? "") ? slide.highlightColor : undefined);
  const current = () => slides()[shown()];
  return (
    <Show when={slides().length > 0}>
      <section id={props.id} class={["uf-headline", props.class]} data-paused={paused() ? "" : undefined}>
        <div class="uf-headline-box">
          <h1 class="uf-visually-hidden">Free, unbiased, public data for everyone</h1>
          <div class="uf-headline-stage">
            <For each={slides()}>
              {(slide, at) => (
                <p class="uf-headline-slide" data-state={at() === shown() ? "current" : "away"} aria-hidden={at() === shown() ? undefined : "true"}>
                  <Line prefix={slide.line1Prefix} highlight={slide.line1Highlight} suffix={slide.line1Suffix} color={color(slide)} />
                  <Line prefix={slide.line2Prefix} highlight={slide.line2Highlight} suffix={slide.line2Suffix} color={color(slide)} />
                </p>
              )}
            </For>
          </div>
          <div class="uf-headline-cta" onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)} onFocusIn={() => setHeld(true)} onFocusOut={() => setHeld(false)}>
            <Show
              when={!current()?.brand}
              fallback={
                <button type="button" class="uf-headline-explore" aria-disabled="true" title="Search isn't available in this demo.">
                  Explore
                  <svg viewBox="0 0 16 16" aria-hidden="true">
                    <path d="M2 8h11M9 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                </button>
              }
            >
              <Show when={current()?.ctaUrl}>
                {(url) => (
                  <a class="uf-headline-explore" href={publicHref(url())}>
                    Explore
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                      <path d="M2 8h11M9 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
                    </svg>
                  </a>
                )}
              </Show>
            </Show>
          </div>
          <div class="uf-headline-controls">
            <Show when={paused()}>
              <button type="button" class="uf-headline-control" aria-label="Previous headline" onClick={() => step(-1)}>
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M14 8H3M7 4 3 8l4 4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </button>
              <button type="button" class="uf-headline-control" aria-label="Next headline" onClick={() => step(1)}>
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M2 8h11M9 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </button>
            </Show>
            <button type="button" class="uf-headline-control uf-headline-pause" aria-label={paused() ? "Resume rotation" : "Pause rotation"} onClick={() => setPaused((now) => !now)}>
              <Show when={!paused()}>
                <For each={[shown()]}>
                  {() => (
                    <svg class="uf-headline-ring" viewBox="0 0 50 50" aria-hidden="true" data-held={held() ? "" : undefined}>
                      <circle cx="25" cy="25" r="23.75" pathLength="100" />
                    </svg>
                  )}
                </For>
              </Show>
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <Show when={paused()} fallback={<path d="M5 3v10M11 3v10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />}>
                  <path d="M5 3l8 5-8 5z" fill="currentColor" />
                </Show>
              </svg>
            </button>
          </div>
        </div>
      </section>
    </Show>
  );
}
