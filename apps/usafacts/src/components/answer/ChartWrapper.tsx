import type { JSX } from "@solidjs/web";
import type { ImageAsset } from "@cms/solid/image";
import { editable } from "@cms/solid/edit";
import { RichText } from "@cms/solid/richtext";
import { Dynamic } from "@solidjs/web";
import { Show } from "solid-js";
import { ChartContext } from "./chart";
import { DownloadMenu } from "./DownloadMenu";
import Sources, { uniqueSources } from "./Sources";

const WIDTHS: Readonly<Record<string, string>> = {
  Normal: "normal",
  Large: "large",
  "Extra large": "extra-large",
  "Full page (8 columns)": "full-8",
  "Full page (12 columns)": "full-12",
};

type RichTextValue = Parameters<typeof RichText>[0]["doc"];

/**
 * A chart in its card (CHART-4): the title and subtitle, the chart, its text, footnote and sources. The chart offers
 * the image and the CSV to download. The chart's text opens in place, as the sources do, where the live site opens a dialog. The AI
 * disclaimer, sharing and the chat entry are left out (COMP-3). A chart that can't be drawn shows the wrapper's image
 * (CHART-3).
 */
export default function ChartWrapper(props: {
  title?: string;
  subtitle?: string;
  chartText?: RichTextValue;
  chartExplanationTriggerText?: string;
  footnote?: string;
  headingLevel?: string;
  sources?: unknown;
  image?: ImageAsset;
  csv?: { url?: string };
  width?: string;
  children?: JSX.Element;
}) {
  const hasText = () => (props.chartText?.content?.length ?? 0) > 0;
  return (
    <figure class="uf-chart" data-width={WIDTHS[props.width ?? ""] ?? "normal"}>
      <ChartContext
        value={{
          get title() {
            return props.title;
          },
          get image() {
            return props.image;
          },
          get csv() {
            return props.csv?.url;
          },
        }}
      >
        <div class="uf-chart-inner">
          {/* The wrapper's own downloads, unless a chart inside offers its own (a Flourish chart's data). */}
          <DownloadMenu image={props.image?.url} csv={props.csv?.url} title={props.title} from="wrapper" />
          <Show when={props.title || props.subtitle}>
            <div class="uf-chart-head">
              <Show when={props.title}>
                <Dynamic component={props.headingLevel === "h3" ? "h3" : "h2"} class="uf-chart-title" data-cms-edit={editable("title")}>
                  {props.title}
                </Dynamic>
              </Show>
              <Show when={props.subtitle}>
                <p class="uf-chart-subtitle" data-cms-edit={editable("subtitle")}>
                  {props.subtitle}
                </p>
              </Show>
            </div>
          </Show>
          <div class="uf-chart-body">{props.children}</div>
          <figcaption class="uf-chart-foot">
            <Show when={hasText()}>
              <details class="uf-chart-text">
                <summary>{props.chartExplanationTriggerText || "This chart described"}</summary>
                <RichText doc={props.chartText} />
              </details>
            </Show>
            <Show when={props.footnote}>
              <p class="uf-chart-footnote" data-cms-edit={editable("footnote")}>
                {props.footnote}
              </p>
            </Show>
            <div class="uf-chart-foot-row">
              <Sources sources={uniqueSources(props.sources)} />
              <span class="uf-chart-mark" aria-hidden="true">
                USAFacts
              </span>
            </div>
          </figcaption>
        </div>
      </ChartContext>
    </figure>
  );
}
