import { For, Show, createSignal } from "solid-js";
import { ArrowButton } from "../layout/track";
import { publicHref } from "../../links";
import { LayoutGrid } from "../layout/LayoutGrid";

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
  const count = () => items().length;
  const go = (step: 1 | -1) => setCurrent((at) => (at + step + count()) % count());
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
            <div class="uf-answer-carousel-stage" aria-hidden="true">
              <For each={items()}>{(item) => <p class="uf-answer-carousel-title display-1">{item.title}</p>}</For>
            </div>
          </div>
          <div class="uf-answer-carousel-facts" aria-live="polite">
            <For each={items()}>
              {(item, at) => (
                <div class="uf-answer-carousel-slide" data-state={state(at())} aria-hidden={state(at()) === "current" ? undefined : "true"} inert={state(at()) === "current" ? undefined : true}>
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
