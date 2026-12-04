import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { Icon } from "../../icons/Icon";
import { publicHref } from "../../shared/links";
import { fileName } from "./chart";

/**
 * A chart's downloads (download-menu.tsx): the round magenta button at the head's right, which opens a menu of the
 * image and the data. It closes on Escape and on a press outside (the header's dismiss script).
 */
export function DownloadMenu(props: { image?: string; csv?: string; title?: string; from?: "wrapper" }): JSX.Element {
  return (
    <Show when={props.image || props.csv}>
      <details class="uf-chart-download" data-dismiss="" data-from={props.from}>
        <summary aria-label="download">
          <Icon name="download-16" />
        </summary>
        <ul class="uf-chart-downloads">
          <Show when={props.image}>
            {(href) => (
              <li>
                <a class="body-md" href={publicHref(href())} download={fileName(props.title, "image.png")}>
                  Download image
                </a>
              </li>
            )}
          </Show>
          <Show when={props.csv}>
            {(href) => (
              <li>
                <a class="body-md" href={publicHref(href())} download={fileName(props.title, "data.csv")}>
                  Download CSV
                </a>
              </li>
            )}
          </Show>
        </ul>
      </details>
    </Show>
  );
}
