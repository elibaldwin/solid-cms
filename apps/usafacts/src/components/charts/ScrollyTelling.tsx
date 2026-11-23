import { editable } from "@cms/solid/edit";
import { RichText, type RichTextValue } from "@cms/solid/richtext";
import { createMemo, createSignal, For, onSettled, Show } from "solid-js";
import { flourishHeldBack } from "../../hosts";
import { flourishAddress } from "./embeds";

interface Step {
  title?: string;
  body?: RichTextValue;
  flourishId?: string;
}

/** How near the viewport the charts start loading. */
const NEAR = "600px 0px";

/** The chart each step shows, by its place in the list of charts: its own, else the one before it. */
export function chartsOf(steps: readonly Step[]): { ids: string[]; at: number[] } {
  const ids: string[] = [];
  const at: number[] = [];
  let current = 0;
  for (const step of steps) {
    const id = String(step.flourishId ?? "").trim();
    if (/^\d+$/.test(id) && !flourishHeldBack.has(id)) {
      const known = ids.indexOf(id);
      current = known >= 0 ? known : ids.push(id) - 1;
    }
    at.push(current);
  }
  return { ids, at };
}

/**
 * A story told in steps (CHART-7): the steps scroll by on one side while a chart stays in view on the other, and each
 * step brings its chart forward as it crosses the middle of the screen. On a phone the steps pass over the chart. The
 * charts are Flourish visualisations through Flourish's public embed (CHART-6), each loaded as its step comes near, so
 * moving between them doesn't reload one. An island: the script follows the scrolling.
 */
export default function ScrollyTelling(props: { steps?: Step[]; id?: string; class?: string }) {
  const steps = () => props.steps ?? [];
  const charts = createMemo(() => chartsOf(steps()));
  const [active, setActive] = createSignal(0);
  const [wanted, setWanted] = createSignal<ReadonlySet<number>>(new Set());
  const [ready, setReady] = createSignal(false);
  const chartAt = (step: number) => charts().at[step] ?? 0;
  let root: HTMLElement | undefined;

  onSettled(() => {
    const element = root;
    if (!element) return;
    setReady(true);
    let near = false;
    const want = (step: number) => {
      if (!near) return;
      const at = Number(element.querySelector<HTMLElement>(`[data-step="${step}"]`)?.dataset.chart ?? 0);
      setWanted((before) => (before.has(at) && before.has(at + 1) ? before : new Set([...before, at, at + 1])));
    };
    const approach = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        approach.disconnect();
        near = true;
        want(Number(element.dataset.active ?? 0));
      },
      { rootMargin: NEAR },
    );
    const middle = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const step = Number((entry.target as HTMLElement).dataset.step);
          setActive(step);
          want(step);
        }
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    approach.observe(element);
    for (const step of element.querySelectorAll(".uf-scrolly-step")) middle.observe(step);
    return () => {
      approach.disconnect();
      middle.disconnect();
    };
  });

  return (
    <section
      ref={root}
      id={props.id}
      class={["uf-scrolly uf-layout", props.class]}
      aria-label={steps()[0]?.title?.trim() || "Story in steps"}
      data-active={String(active())}
      data-ready={ready() ? "" : undefined}
    >
      <div class="uf-layout-grid uf-scrolly-grid">
        <div class="uf-scrolly-steps">
          <For each={steps()}>
            {(step, index) => (
              <article class="uf-scrolly-step" data-step={String(index())} data-chart={String(chartAt(index()))} aria-current={active() === index() ? "step" : undefined}>
                <div class="uf-scrolly-card">
                  <Show when={step.title?.trim()}>
                    <h4 class="uf-scrolly-title" data-cms-edit={editable(`steps.${index()}.title`)}>
                      {step.title}
                    </h4>
                  </Show>
                  <div class="uf-scrolly-body uf-rich-text" data-cms-edit={editable(`steps.${index()}.body`)}>
                    <RichText doc={step.body} />
                  </div>
                </div>
              </article>
            )}
          </For>
        </div>
        <div class="uf-scrolly-visual">
          <div class="uf-scrolly-chart">
            <p class="uf-note uf-scrolly-note">This chart isn't available here.</p>
            <For each={charts().ids}>
              {(id, index) => (
                <iframe
                  class="uf-scrolly-frame"
                  title={`${steps()[0]?.title?.trim() || "Chart"} (${index() + 1} of ${charts().ids.length})`}
                  src={wanted().has(index()) ? flourishAddress(id) : undefined}
                  data-shown={chartAt(active()) === index() ? "" : undefined}
                  scrolling="no"
                />
              )}
            </For>
          </div>
        </div>
      </div>
    </section>
  );
}
