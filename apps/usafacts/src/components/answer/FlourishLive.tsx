import { Image } from "@cms/solid/image";
import { isServer } from "@solidjs/web";
import { For, NoHydration, Show, createEffect } from "solid-js";
import { fileName, toCsv, useChart } from "./chart";
import { chartHref, chartJson, chartRows, liveState, skeletonHeights, type FlourishJson, type SkeletonHeight } from "./flourish";
import { publicHref } from "../../links";

/** How near the viewport a chart is when it starts, and how long it has to draw before its fallback stays. */
const NEAR = "600px 0px";
const DRAW_MS = 15_000;
/** The largest CSV offered from a chart's own data, which travels in the page as its link. */
const CSV_CHARS = 100_000;

/**
 * A Flourish chart, drawn with Flourish's Live API as an island (CHART-2) when the key is set: it starts when it nears
 * the viewport, in a box of the height the content declares. Until it has drawn, and whenever it can't be, it shows
 * what the server rendered, which is also what a reader without script sees (CHART-3): the wrapper's image; with no
 * image, a plain table of the chart's data; and last, a line saying the chart isn't available.
 */
export default function FlourishLive(props: { json?: unknown; remoteJsonUrl?: unknown; skeletonHeight?: SkeletonHeight }) {
  const chart = useChart();
  // The key is read on the server only, and handed to the page with the chart that needs it.
  const key = isServer ? process.env.FLOURISH_API_KEY || undefined : undefined;
  const json = () => chartJson(props.json);
  // A remote chart's data is fetched from this origin when the chart starts, and isn't written into the page.
  const href = () => chartHref(props.remoteJsonUrl);
  const rows = () => chartRows(json());
  const columns = () => Object.keys(rows()?.[0] ?? {});
  const live = () => Boolean(key && (json() || href()));
  const csv = () => {
    if (chart.csv) return chart.csv;
    const found = rows();
    const text = found ? toCsv(found) : "";
    return text && text.length <= CSV_CHARS ? `data:text/csv;charset=utf-8,${encodeURIComponent(text)}` : undefined;
  };
  const table = (caption: string, hidden: boolean) => (
    <div class={hidden ? "uf-visually-hidden" : "uf-table-scroll"}>
      <table class="uf-data-table">
        <caption class="uf-visually-hidden">{caption}</caption>
        <thead>
          <tr>
            <For each={columns()}>{(column) => <th scope="col">{column}</th>}</For>
          </tr>
        </thead>
        <tbody>
          <For each={hidden ? rows() : rows()!.slice(0, 50)}>
            {(row) => (
              <tr>
                <For each={columns()}>{(column) => <td>{String(row[column] ?? "")}</td>}</For>
              </tr>
            )}
          </For>
        </tbody>
      </table>
    </div>
  );
  let root: HTMLDivElement | undefined;
  let box: HTMLDivElement | undefined;

  createEffect(
    () => json() ?? href(),
    (source) => {
    const fallback = root?.querySelector<HTMLElement>(":scope > .uf-flourish-fallback");
    const apiKey = fallback?.dataset.flourishKey;
    if (!source || !apiKey || !root || !box) return;
    const figure = root;
    const container = box;
    let stopped = false;
    const failed = setTimeout(() => {
      stopped = true;
      figure.dataset.state = "failed";
      container.replaceChildren();
    }, DRAW_MS);
    const start = async () => {
      const data: FlourishJson = typeof source === "string" ? ((await (await fetch(source)).json()) as FlourishJson) : source;
      const { default: Flourish } = await import("@flourish/live-api");
      if (stopped) return;
      const live = new Flourish.Live({
        ...data,
        container,
        api_key: apiKey,
        state: liveState(data.state),
        callback: () => {
          if (stopped) return;
          clearTimeout(failed);
          figure.dataset.state = "drawn";
        },
      });
      const title = figure.closest("figure")?.querySelector(".uf-chart-title")?.textContent;
      if (title) live.iframe?.setAttribute("title", title);
    };
    const near = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        near.disconnect();
        start().catch(() => {
          stopped = true;
          clearTimeout(failed);
          figure.dataset.state = "failed";
        });
      },
      { rootMargin: NEAR },
    );
    near.observe(figure);
    return () => {
      stopped = true;
      near.disconnect();
      clearTimeout(failed);
    };
    },
  );

  return (
    <>
      <div ref={root} class="uf-flourish" style={skeletonHeights(props.skeletonHeight)}>
        <div ref={box} class="uf-flourish-live" />
        <NoHydration>
          <div class="uf-flourish-fallback" data-flourish-key={live() ? key : undefined}>
            <Show when={chart.image?.url} fallback={<Show when={rows()} fallback={<p class="uf-note">This chart isn't available here.</p>}>{table(chart.title ?? "Chart data", false)}</Show>}>
              <Image asset={chart.image} alt={chart.title ?? ""} class="uf-chart-image" />
            </Show>
          </div>
        </NoHydration>
      </div>
      <NoHydration>
        {/* The data in words, for a reader who can't see the chart, and to download (CHART-4). */}
        <Show when={rows() && (chart.image?.url || live())}>{table(chart.title ? `${chart.title}: the data` : "The chart's data", true)}</Show>
        {/* The live site's round download button, at the card's top right: it opens to the image and the data. */}
        <Show when={chart.image?.url || csv()}>
          <details class="uf-chart-download">
            <summary aria-label="Download">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 4v11m-5-5 5 5 5-5M5 19h14" />
              </svg>
            </summary>
            <p class="uf-chart-downloads">
            <Show when={chart.image?.url}>
              {(href) => (
                <a href={publicHref(href())} download={fileName(chart.title, "image.png")}>
                  Download image
                </a>
              )}
            </Show>
            <Show when={csv()}>
              {(href) => (
                <a href={publicHref(href())} download={fileName(chart.title, "data.csv")}>
                  Download CSV
                </a>
              )}
            </Show>
            </p>
          </details>
        </Show>
      </NoHydration>
    </>
  );
}
