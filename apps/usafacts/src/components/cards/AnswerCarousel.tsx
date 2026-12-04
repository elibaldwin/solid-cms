import { For, Show, createEffect, createSignal, onSettled, untrack } from "solid-js";
import { ArrowButton } from "../../blocks/layout/track";
import { publicHref } from "../../shared/links";
import { LayoutGrid } from "../../blocks/layout/layout-grid/LayoutGrid";

interface Item {
  answerPage?: unknown;
  customTitle?: string;
  ctaCopy?: string;
}

interface AnswerPage {
  path?: string;
  answerCard?: { title?: string };
}

const COLORS = ["blue", "lavender", "yellow"] as const;

/**
 * Fast facts (HOME-1): answer pages' sentences one at a time, read through their references (REL-3), on a band whose
 * color changes with each. From md up, the ones before and after show faintly at the band's top and foot. The arrows go up and down,
 * or left and right on a phone. Its impression analytics aren't sent.
 */
export default function AnswerCarousel(props: { heading?: string; answerPages?: Item[]; id?: string; class?: string }) {
  const items = () =>
    (props.answerPages ?? [])
      .map((item) => {
        const page = item.answerPage as AnswerPage | undefined;
        return { title: item.customTitle?.trim() || page?.answerCard?.title?.trim(), url: page?.path, cta: item.ctaCopy?.trim() || "See the data" };
      })
      .filter((item) => item.title && item.url);
  const [current, setCurrent] = createSignal(0);
  // Which way the last step went: the facts slide in from that side on a phone, as live's do.
  const [went, setWent] = createSignal<"next" | "back" | undefined>();
  // The fact the last step left: on a phone only it slides out, as on live only the fact that stops being current does.
  const [leaving, setLeaving] = createSignal<number | undefined>();
  const count = () => items().length;
  const go = (step: 1 | -1) => {
    setWent(step === 1 ? "next" : "back");
    setLeaving(current() % Math.max(count(), 1));
    setCurrent((at) => (at + step + count()) % count());
  };
  // From md, as live's: each fact is placed in the band's box by its top and left, measured, so a step moves it there.
  // The current one is centred in the row; the ones before and after show 60 px at the box's top and foot; the next
  // ones out wait past the edges. Until it is measured (or with no script), the stylesheet places them.
  let layer: HTMLDivElement | undefined;
  let stage: HTMLDivElement | undefined;
  const SHOW = 60;
  const [places, setPlaces] = createSignal<{ top: number; left: number; width: number }[] | undefined>();
  const place = (shown: number, n: number) => {
    if (!layer || !stage || getComputedStyle(stage).display === "none") return void setPlaces(undefined);
    const box = layer.getBoundingClientRect();
    const row = stage.getBoundingClientRect();
    const now = shown % Math.max(n, 1);
    const slides = [...layer.querySelectorAll<HTMLElement>(":scope > .uf-answer-carousel-slide")];
    setPlaces(
      slides.slice(0, n).map((slide, at) => {
        const title = slide.firstElementChild?.getBoundingClientRect().height ?? 0;
        const step = (at - now + n) % n;
        const width = row.width;
        if (step === 0) return { top: row.top - box.top + (row.height - title) / 2, left: row.left - box.left, width };
        if (n > 1 && step === 1) return { top: box.height - SHOW, left: 0, width };
        if (n > 2 && step === n - 1) return { top: SHOW - title, left: 0, width };
        if (n > 3 && step === n - 2) return { top: -2 * title, left: 0, width };
        return { top: box.height + 2 * title, left: 0, width };
      }),
    );
  };
  onSettled(() => {
    const observer = new ResizeObserver(() => place(untrack(current), untrack(count)));
    if (layer) observer.observe(layer);
    return () => observer.disconnect();
  });
  createEffect(
    () => [current(), count()] as const,
    ([shown, n]) => place(shown, n),
  );
  const state = (at: number) => {
    const n = count();
    const now = current() % Math.max(n, 1);
    if (at === now) return "current";
    if (n > 2 && at === (now - 1 + n) % n) return "previous";
    if (n > 1 && at === (now + 1) % n) return "next";
    return "away";
  };
  const heading = () => props.heading?.trim() || "Fast facts:";
  return (
    <Show when={count() > 0}>
      <LayoutGrid as="section" id={props.id} class={["uf-answer-carousel", props.class]} data-color={COLORS[current() % COLORS.length]} aria-roledescription="carousel" aria-label={heading()}>
        <div class="uf-answer-carousel-inner">
          <h2 class="uf-answer-carousel-heading display-4">{heading()}</h2>
          <div class="uf-answer-carousel-row">
            <div class="uf-answer-carousel-arrows" data-at="side">
              <ArrowButton direction="up" label="Previous fact" size="medium" onClick={() => go(-1)} />
              <ArrowButton direction="down" label="Next fact" size="medium" onClick={() => go(1)} />
            </div>
            {/* From md, as live's: the row is as tall as the tallest fact, whichever is showing. */}
            <div ref={(element) => (stage = element)} class="uf-answer-carousel-stage" aria-hidden="true">
              <For each={items()}>{(item) => <p class="uf-answer-carousel-title display-1">{item.title}</p>}</For>
            </div>
          </div>
          <div ref={(element) => (layer = element)} class="uf-answer-carousel-facts" data-placed={places() ? "" : undefined} data-went={went()} aria-live="polite">
            <For each={items()}>
              {(item, at) => (
                <div
                  class="uf-answer-carousel-slide"
                  data-state={state(at())}
                  data-leaving={leaving() === at() ? "" : undefined}
                  style={places()?.[at()] ? { "--uf-ac-top": `${places()![at()]!.top}px`, "--uf-ac-left": `${places()![at()]!.left}px`, "--uf-ac-width": `${places()![at()]!.width}px` } : undefined}
                  aria-hidden={state(at()) === "current" ? undefined : "true"}
                  inert={state(at()) === "current" ? undefined : true}
                >
                  <p class="uf-answer-carousel-title display-1">{item.title}</p>
                  <a class="uf-btn" data-look="outline-on-grey" href={publicHref(item.url)} target="_blank" rel="noopener">
                    {item.cta}
                  </a>
                </div>
              )}
            </For>
          </div>
          <div class="uf-answer-carousel-arrows" data-at="below">
            <ArrowButton direction="left" label="Previous fact" size="medium" onClick={() => go(-1)} />
            <ArrowButton direction="right" label="Next fact" size="medium" onClick={() => go(1)} />
          </div>
        </div>
      </LayoutGrid>
    </Show>
  );
}
