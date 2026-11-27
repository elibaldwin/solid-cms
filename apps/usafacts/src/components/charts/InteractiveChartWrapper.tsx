import type { ImageAsset } from "@cms/solid/image";
import { editable } from "@cms/solid/edit";
import { RichText, type RichTextValue } from "@cms/solid/richtext";
import type { JSX } from "@solidjs/web";
import { Dynamic } from "@solidjs/web";
import { createSignal, For, Show } from "solid-js";
import { ChartContext, screenshot } from "../answer/chart";
import { SourcesInline, uniqueSources } from "../answer/Sources";
import { placeText } from "../related/place";
import FlourishFrame from "./FlourishFrame";

const WIDTHS: Readonly<Record<string, string>> = {
  Normal: "normal",
  Large: "large",
  "Extra large": "extra-large",
  "Full page (8 columns)": "full-8",
  "Full page (12 columns)": "full-12",
};

interface Props {
  flourishIds?: readonly { id?: string }[];
  experienceType?: string;
  title?: string;
  defaultPickerValue?: string;
  prePickerTitle?: string;
  postPickerTitle?: string;
  subtitle?: string;
  paginatorItems?: readonly { description?: string }[];
  chartText?: RichTextValue;
  headingLevel?: string;
  sources?: unknown;
  image?: ImageAsset;
  width?: string;
  id?: string;
  children?: JSX.Element;
}

/**
 * Flourish charts by their ids in a chart's card (CHART-6), through Flourish's public embed: the first one, or each in
 * turn with Back and Next and the words for each between them. A picker's title names the place its first chart is
 * for, the default one (the US): the list of places comes from the second chart's data at Flourish, which the public
 * embed doesn't give, so it isn't offered. Interactions aren't reported (QUIET-2).
 */
export default function InteractiveChartWrapper(props: Props) {
  const ids = () => (props.flourishIds ?? []).map((each) => each?.id?.trim()).filter((id): id is string => Boolean(id));
  const paginated = () => props.experienceType === "paginated" && ids().length > 1;
  const shownIds = () => (paginated() ? ids() : ids().slice(0, 1));
  const [page, setPage] = createSignal(0);
  const place = () => props.defaultPickerValue?.trim() || "US";
  const picker = () => props.experienceType === "picker" && Boolean(props.prePickerTitle?.trim() || props.postPickerTitle?.trim());
  const hasText = () => (props.chartText?.content?.length ?? 0) > 0;
  const last = () => shownIds().length - 1;
  return (
    <figure id={props.id} class="uf-chart uf-icw" data-width={WIDTHS[props.width ?? ""] ?? "normal"}>
      <ChartContext
        value={{
          get title() {
            return props.title;
          },
          get image() {
            return props.image?.url ? { ...props.image, url: screenshot(props.image.url)! } : props.image;
          },
        }}
      >
        <div class="uf-chart-inner">
          <Show when={props.title || props.subtitle || picker()}>
            <div class="uf-chart-head">
              <Show
                when={picker()}
                fallback={
                  <Show when={props.title}>
                    <Dynamic component={props.headingLevel === "h3" ? "h3" : "h2"} class="uf-chart-title display-3" data-cms-edit={editable("title")}>
                      {props.title}
                    </Dynamic>
                  </Show>
                }
              >
                <Dynamic component={props.headingLevel === "h3" ? "h3" : "h2"} class="uf-chart-title display-3">
                  {placeText(props.prePickerTitle, place()).trim()} <span class="uf-icw-place">{place()}</span>
                  {placeText(props.postPickerTitle, place())}
                </Dynamic>
              </Show>
              <Show when={props.subtitle}>
                <p class="uf-chart-subtitle" data-cms-edit={editable("subtitle")}>
                  {props.subtitle}
                </p>
              </Show>
            </div>
          </Show>
          <div class="uf-chart-body">
            <Show when={shownIds().length > 0} fallback={props.children}>
              <div class="uf-icw-pages" data-paginated={paginated() ? "" : undefined}>
                <For each={shownIds()}>
                  {(id, at) => (
                    <div class="uf-icw-page" data-current={at() === page() ? "" : undefined} aria-hidden={at() === page() ? undefined : "true"}>
                      <FlourishFrame flourishId={id} type="visualisation" title={props.title} />
                    </div>
                  )}
                </For>
              </div>
            </Show>
            <Show when={paginated()}>
              <div class="uf-icw-nav">
                <button type="button" class="uf-icw-step cta-text" data-look="back" disabled={page() === 0} onClick={() => setPage((at) => Math.max(0, at - 1))}>
                  Back
                </button>
                <div class="uf-icw-words body-sm" aria-live="polite">
                  <For each={shownIds()}>{(_, at) => <p data-current={at() === page() ? "" : undefined}>{props.paginatorItems?.[at()]?.description}</p>}</For>
                </div>
                <Show
                  when={page() < last()}
                  fallback={
                    <button type="button" class="uf-icw-step cta-text" data-look="back" onClick={() => setPage(0)}>
                      Restart
                    </button>
                  }
                >
                  <button type="button" class="uf-icw-step cta-text" onClick={() => setPage((at) => Math.min(last(), at + 1))}>
                    Next
                  </button>
                </Show>
              </div>
              <div class="uf-icw-dots">
                <For each={shownIds()}>
                  {(_, at) => <button type="button" class="uf-icw-dot" aria-label={`Chart ${at() + 1} of ${shownIds().length}`} aria-current={at() === page() ? "step" : undefined} onClick={() => setPage(at())} />}
                </For>
              </div>
            </Show>
          </div>
          <figcaption class="uf-chart-foot">
            <Show when={hasText()}>
              <details class="uf-chart-text">
                <summary>This chart described</summary>
                <RichText doc={props.chartText} />
              </details>
            </Show>
            <div class="uf-chart-foot-row">
              <SourcesInline sources={uniqueSources(props.sources)} />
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
