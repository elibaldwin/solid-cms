import type { JSX } from "@solidjs/web";
import type { ImageAsset } from "@cms/solid/image";
import { Dynamic } from "@solidjs/web";
import { Show } from "solid-js";
import { ChartContext } from "./chart";
import Sources, { uniqueSources } from "./Sources";

const WIDTHS: Readonly<Record<string, string>> = {
  Normal: "normal",
  Large: "large",
  "Extra large": "extra-large",
  "Full page (8 columns)": "full-8",
  "Full page (12 columns)": "full-12",
};

/**
 * A chart in its card (CHART-4): the title and subtitle, the chart, its footnote and sources. The chart's text, the AI
 * explanation and the chat entry are left out (COMP-3). A chart that can't be drawn shows the wrapper's image (CHART-3).
 */
export default function ChartWrapper(props: {
  title?: string;
  subtitle?: string;
  footnote?: string;
  headingLevel?: string;
  sources?: unknown;
  image?: ImageAsset;
  width?: string;
  children?: JSX.Element;
}) {
  return (
    <figure class="uf-chart" data-width={WIDTHS[props.width ?? ""] ?? "normal"}>
      <ChartContext value={{ title: props.title, image: props.image }}>
        <div class="uf-chart-inner">
          <Show when={props.title || props.subtitle}>
            <div class="uf-chart-head">
              <Show when={props.title}>
                <Dynamic component={props.headingLevel === "h3" ? "h3" : "h2"} class="uf-chart-title">
                  {props.title}
                </Dynamic>
              </Show>
              <Show when={props.subtitle}>
                <p class="uf-chart-subtitle">{props.subtitle}</p>
              </Show>
            </div>
          </Show>
          <div class="uf-chart-body">{props.children}</div>
          <figcaption class="uf-chart-foot">
            <Show when={props.footnote}>
              <p class="uf-chart-footnote">{props.footnote}</p>
            </Show>
            <Sources sources={uniqueSources(props.sources)} />
          </figcaption>
        </div>
      </ChartContext>
    </figure>
  );
}
