import type { JSX } from "@solidjs/web";
import { isServer } from "@solidjs/web";
import { NoHydration, Show, untrack } from "solid-js";

/**
 * What a chart in a frame shows besides itself, for every kind (CLOAD-1, CLOAD-3, CLOAD-4). Its box carries the class
 * `uf-chart-box` and the state the chart has reached (`data-state`); the styles in load.css show one of these:
 * - until it has drawn, a skeleton at the height the content gives, as live's;
 * - when it can't be drawn, one line saying so, with a button to try again when that could help. A chart in a card
 *   that is one link has none: a link can't hold a button (NEST-1);
 * - without script, the chart's content in a `noscript`: its picture, else its data. The preview has script, so it
 *   draws none, as a browser reads the page's.
 * `skeleton` puts attributes on the skeleton that the server alone knows (a live chart's key).
 */
export function ChartLoad(props: { retry?: () => void; noscript?: JSX.Element; skeleton?: Record<string, string | undefined> }) {
  // The server's, drawn once: the client neither hydrates nor follows it, nor the noscript.
  const skeleton = untrack(() => props.skeleton);
  return (
    <>
      <NoHydration>
        <div class="uf-chart-skeleton" role="progressbar" aria-label="Chart loading" {...skeleton} />
      </NoHydration>
      <p class="uf-chart-failed body-sm">
        This chart couldn't be loaded.
        <Show when={props.retry}>
          <button type="button" class="uf-chart-retry" onClick={() => props.retry?.()}>
            Try again
          </button>
        </Show>
      </p>
      <NoHydration>
        {isServer
          ? untrack(() => {
              const content = props.noscript;
              return content ? <noscript>{content}</noscript> : undefined;
            })
          : undefined}
      </NoHydration>
    </>
  );
}
