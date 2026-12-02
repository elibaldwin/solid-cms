import { previewValue } from "@cms/solid/edit";
import { Image } from "@cms/solid/image";
import { DownloadMenu } from "./DownloadMenu";
import { isServer } from "@solidjs/web";
import { For, NoHydration, Show, createEffect } from "solid-js";
import { toCsv, useChart } from "./chart";
import { chartHref, chartJson, chartRows, liveState, skeletonHeights, type FlourishJson, type SkeletonHeight } from "./flourish";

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
export default function FlourishLive(props: {
  json?: unknown;
  remoteJsonUrl?: unknown;
  skeletonHeight?: SkeletonHeight;
  /** A chart that is part of a card: no download menu and no data table, and its picture shown until it has drawn. */
  card?: { image?: string; alt?: string; simplified?: boolean };
}) {
  const chart = useChart();
  // The key is read on the server, and handed to the page with the chart that needs it, or to the editor's preview (LOAD-6).
  const key = isServer ? process.env.FLOURISH_API_KEY || undefined : previewValue("flourish-key");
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
      <table class="uf-data-table body-sm">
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
    () => {
      // A plain copy: in the editor's preview the content is reactive, and Flourish posts it to its frame (LOAD-6).
      const source = json() ?? href();
      return { source: typeof source === "object" ? (JSON.parse(JSON.stringify(source)) as FlourishJson) : source, card: Boolean(props.card), simplified: props.card?.simplified };
    },
    ({ source, card, simplified }) => {
    const fallback = root?.querySelector<HTMLElement>(":scope > .uf-flourish-fallback");
    const apiKey = fallback?.dataset.flourishKey;
    if (!source || !apiKey || !root || !box) return;
    const figure = root;
    const container = box;
    let stopped = false;
    let failed: ReturnType<typeof setTimeout> | undefined;
    const start = async () => {
      // The wait counts from the chart's start, not the page's load (LOAD-2).
      failed = setTimeout(() => {
        stopped = true;
        figure.dataset.state = "failed";
        container.replaceChildren();
      }, DRAW_MS);
      const data: FlourishJson = typeof source === "string" ? ((await (await fetch(source)).json()) as FlourishJson) : source;
      const { default: Flourish } = await import("@flourish/live-api");
      if (stopped) return;
      const live = new Flourish.Live({
        ...data,
        container,
        api_key: apiKey,
        state: liveState(data.state, { simplified }),
        callback: () => {
          if (stopped) return;
          clearTimeout(failed);
          figure.dataset.state = "drawn";
        },
      });
      const title = figure.closest("figure")?.querySelector(".uf-chart-title")?.textContent;
      if (title) live.iframe?.setAttribute("title", title);
    };
    // A card's chart starts with the card, as live's does: a carousel's slides beside the screen draw too.
    if (card) {
      start().catch(() => {
        stopped = true;
        clearTimeout(failed);
        figure.dataset.state = "failed";
      });
      return () => {
        stopped = true;
        clearTimeout(failed);
      };
    }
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
            <Show
              when={!props.card}
              fallback={<Show when={props.card?.image}>{(image) => <img src={image()} alt={props.card?.alt ?? ""} width="298" height="239" loading="lazy" />}</Show>}
            >
              <Show when={chart.image?.url} fallback={<Show when={rows()} fallback={<p class="uf-note body-sm">This chart isn't available here.</p>}>{table(chart.title ?? "Chart data", false)}</Show>}>
                <Image asset={chart.image} alt={chart.title ?? ""} class="uf-chart-image" />
              </Show>
            </Show>
          </div>
        </NoHydration>
      </div>
      <NoHydration>
        <Show when={!props.card}>
        {/* The data in words, for a reader who can't see the chart, and to download (CHART-4). */}
        <Show when={rows() && (chart.image?.url || live())}>{table(chart.title ? `${chart.title}: the data` : "The chart's data", true)}</Show>
        {/* The live site's round download button, at the card's top right: it opens to the image and the data. */}
        <DownloadMenu image={chart.image?.url} csv={csv()} title={chart.title} />
        </Show>
      </NoHydration>
    </>
  );
}
