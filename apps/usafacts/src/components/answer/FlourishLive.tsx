import { Image } from "@cms/solid/image";
import { For, Show } from "solid-js";
import { useChart } from "./chart";

type Rows = Record<string, unknown>[];
/** The first list of rows in a chart's inline data, for the plain table a chart falls back to. */
function rowsOf(json: unknown): Rows | undefined {
  const data = (json as { data?: Record<string, unknown> } | undefined)?.data;
  for (const rows of Object.values(data ?? {})) if (Array.isArray(rows) && rows.length > 0 && typeof rows[0] === "object") return rows as Rows;
  return undefined;
}

/**
 * A Flourish chart. Until it can be drawn here, it shows what CHART-3 says a chart always shows: the wrapper's image of
 * it; with no image, a plain table of its inline data; and last, a line saying the chart isn't available.
 */
export default function FlourishLive(props: { json?: unknown; remoteJsonUrl?: string; skeletonHeight?: { mobile?: string; desktop?: string } }) {
  const chart = useChart();
  const rows = () => rowsOf(props.json);
  const columns = () => Object.keys(rows()?.[0] ?? {});
  return (
    <div class="uf-flourish">
      <Show
        when={chart.image?.url}
        fallback={
          <Show when={rows()} fallback={<p class="uf-note">This chart isn't available here.</p>}>
            <div class="uf-table-scroll">
              <table class="uf-data-table">
                <caption class="uf-visually-hidden">{chart.title ?? "Chart data"}</caption>
                <thead>
                  <tr>
                    <For each={columns()}>{(column) => <th scope="col">{column}</th>}</For>
                  </tr>
                </thead>
                <tbody>
                  <For each={rows()!.slice(0, 50)}>
                    {(row) => (
                      <tr>
                        <For each={columns()}>{(column) => <td>{String(row[column] ?? "")}</td>}</For>
                      </tr>
                    )}
                  </For>
                </tbody>
              </table>
            </div>
          </Show>
        }
      >
        <Image asset={chart.image} alt={chart.title ?? ""} class="uf-chart-image" />
      </Show>
    </div>
  );
}
