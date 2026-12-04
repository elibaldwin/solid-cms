import type { JSX } from "@solidjs/web";
import { Show, createSignal, onSettled } from "solid-js";
import Datawrapper from "./datawrapper/Datawrapper";
import FlourishEmbed from "./flourish-embed/FlourishEmbed";
import FlourishLive from "./flourish-live/FlourishLive";
import type { PickedChart } from "./featured";

/** The width a chart lays out at before it is scaled into its card: wide enough for its landscape form. */
const DESIGN_WIDTH = 768;

function Chart(props: { chart: PickedChart }) {
  const chart = () => props.chart;
  return (
    <Show when={chart().kind === "flourish"} fallback={<Show when={chart().kind === "flourish-embed"} fallback={<Datawrapper embedScript={chart().embedScript} hideHeaderFooter={chart().hideHeaderFooter} hideLogo={chart().hideLogo} inCard />}><FlourishEmbed flourishId={chart().flourishId} flourishType={chart().flourishType === "story" ? "story" : "visualisation"} inCard /></Show>}>
      <FlourishLive json={chart().json} remoteJsonUrl={chart().remoteJsonUrl} id={chart().json || chart().remoteJsonUrl ? undefined : chart().id} card={{}} />
    </Show>
  );
}

/**
 * A picked chart drawn live inside a card, as live's spotlight chart: laid out at a design width (or the card's, when
 * wider) and scaled down to fit the card's width and its height cap, never up. It can't be reached by pointer or
 * keyboard, so the card stays one link. A box with a height cap sizes to the scaled chart; one with a fixed height
 * centres it. A Flourish chart picked by its id is drawn with the Live API, as live's is (SPOT-1).
 */
export function ScaledChart(props: { chart: PickedChart; class?: string }): JSX.Element {
  const [width, setWidth] = createSignal(DESIGN_WIDTH);
  const [scale, setScale] = createSignal(1);
  const [natural, setNatural] = createSignal(0);
  let box: HTMLDivElement | undefined;
  let content: HTMLDivElement | undefined;
  onSettled(() => {
    const outer = box;
    const inner = content;
    if (!outer || !inner) return;
    const measure = () => {
      // A box that sizes to the chart reports the chart's height, so its cap is what it may grow to.
      const cap = parseFloat(getComputedStyle(outer).maxHeight);
      const height = Number.isNaN(cap) ? outer.clientHeight : cap;
      const available = outer.clientWidth;
      if (height <= 0 || available <= 0) return;
      setWidth(Math.max(DESIGN_WIDTH, available));
      if (inner.offsetWidth <= 0 || inner.offsetHeight <= 0) return;
      setNatural(inner.offsetHeight);
      setScale(Math.min(available / inner.offsetWidth, height / inner.offsetHeight, 1));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(outer);
    observer.observe(inner);
    // A chart's frame sizes itself after it loads, sometimes more than once.
    const timers = [50, 200, 500, 1000, 2000, 3500].map((delay) => setTimeout(measure, delay));
    measure();
    return () => {
      observer.disconnect();
      timers.forEach(clearTimeout);
    };
  });
  return (
    <div ref={box} class={["uf-scaled-chart", props.class]} data-chart-kind={props.chart.kind} aria-hidden="true" inert>
      <div ref={content} class="uf-scaled-chart-content" style={{ "--chart-width": `${width()}px`, "--chart-scale": String(scale()), "--chart-height": `${natural()}px` }}>
        <Chart chart={props.chart} />
      </div>
    </div>
  );
}

export default ScaledChart;
