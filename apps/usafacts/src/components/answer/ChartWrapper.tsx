import type { JSX } from "@solidjs/web";
import type { ImageAsset } from "@cms/solid/image";
import { editable } from "@cms/solid/edit";
import { RichText } from "@cms/solid/richtext";
import { Dynamic } from "@solidjs/web";
import { createUniqueId, For, Show } from "solid-js";
import { Icon } from "../../icons/Icon";
import { htmlDoc } from "../text/html-doc";
import { ChartContext, screenshot } from "./chart";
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

/** The overlay's close, where the live one has it: over the chart on a phone, over the text from lg. */
function CloseHead(props: { id: string; class: string }) {
  return (
    <div class={["uf-modal-head uf-panel-head", props.class]}>
      <span />
      <button type="button" class="uf-modal-close" data-look="ring" command="close" commandfor={props.id} aria-label="close">
        <Icon name="close-16" />
      </button>
    </div>
  );
}

/**
 * A chart in its card (CHART-4): the title and subtitle, the chart, its text, footnote and sources. The chart offers
 * the image and the CSV to download. Its text opens the live overlay, with the chart again beside it. Sharing and the
 * chat entry are left out (COMP-3). A chart that can't be drawn shows the wrapper's image
 * (CHART-3).
 */
/** A section under a chart's description (explain-this-chart.tsx): what kind of chart it is, or its context. */
type InfoSection = { header?: string; text?: string };
const filledSection = (section: unknown): InfoSection | undefined => {
  const value = section as InfoSection | undefined;
  return value?.header?.trim() && value.text?.trim() ? value : undefined;
};

export default function ChartWrapper(props: {
  legacy?: unknown;
  title?: string;
  subtitle?: string;
  chartText?: RichTextValue;
  chartExplanationTriggerText?: string;
  footnote?: string;
  headingLevel?: string;
  sources?: unknown;
  image?: ImageAsset;
  /** Its data: an address, or a library asset (a Builder file the import brought in, FILES-3). */
  csv?: { url?: string; asset?: { url?: string } };
  width?: string;
  shouldHideAiDisclaimer?: boolean;
  id?: string;
  class?: string;
  children?: JSX.Element;
}) {
  const hasText = () => (props.chartText?.content?.length ?? 0) > 0;
  // The image the chart is drawn from when it can't be drawn, and offered for download, with its screenshot token filled.
  const image = () => (props.image?.url ? { ...props.image, url: screenshot(props.image.url)! } : props.image);
  const csvUrl = () => props.csv?.asset?.url ?? props.csv?.url;
  const trigger = () => props.chartExplanationTriggerText || "This chart described";
  const described = `uf-described-${createUniqueId()}`;
  // The kept options hold what kind of chart it is and its context, as live shows them under the description.
  const sections = () => {
    const legacy = props.legacy as { chartDefinition?: unknown; chartContext?: unknown } | undefined;
    return [filledSection(legacy?.chartDefinition), filledSection(legacy?.chartContext)].filter((section): section is InfoSection => section !== undefined);
  };
  return (
    // The block is as wide as its column, as the live builder-block is; the card inside reaches past it.
    <div id={props.id} class={["uf-chart-block", props.class]}>
    <figure class="uf-chart" data-width={WIDTHS[props.width ?? ""] ?? "normal"}>
      <ChartContext
        value={{
          get title() {
            return props.title;
          },
          get image() {
            return image();
          },
          get csv() {
            return csvUrl();
          },
        }}
      >
        <div class="uf-chart-inner">
          {/* The wrapper's own downloads, unless a chart inside offers its own (a Flourish chart's data). */}
          <DownloadMenu image={image()?.url} csv={csvUrl()} title={props.title} from="wrapper" />
          <Show when={props.title || props.subtitle}>
            <div class="uf-chart-head">
              <Show when={props.title}>
                <Dynamic component={props.headingLevel === "h3" ? "h3" : "h2"} class="uf-chart-title display-3" data-cms-edit={editable("title")}>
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
            <Show when={props.footnote}>
              <p class="uf-chart-footnote body-sm" data-cms-edit={editable("footnote")}>
                {props.footnote}
              </p>
            </Show>
            {/* The live footer row (chart-wrapper.tsx): the description and the sources, then the logo. */}
            <div class="uf-chart-foot-row">
              <div class="uf-chart-actions">
                <Show when={hasText()}>
                  <button type="button" class="uf-chart-described cta-text" command="show-modal" commandfor={described} aria-haspopup="dialog">
                    <span class="uf-sources-line">
                      {trigger()}
                      <Icon name="arrow-right-full" class="uf-sources-arrow" />
                    </span>
                  </button>
                  {/* The live overlay (explain-this-chart.tsx): the chart again under its title, and its text beside it from
                      lg, below it before that. */}
                  <dialog id={described} class="uf-modal uf-described" closedby="any" aria-labelledby={`${described}-title`}>
                    <div class="uf-described-frame">
                      <CloseHead id={described} class="uf-described-close-phone" />
                      <div class="uf-described-chart">
                        <div>
                          <h2 class="display-3">{props.title}</h2>
                          <Show when={props.subtitle}>
                            <p class="body-md">{props.subtitle}</p>
                          </Show>
                        </div>
                        {props.children}
                      </div>
                      <div class="uf-described-side">
                        <CloseHead id={described} class="uf-described-close-wide" />
                        <div class="uf-described-scroll">
                          <div class="uf-described-text">
                            <div class="uf-described-heading">
                              <h3 id={`${described}-title`} class="display-3">{trigger()}</h3>
                              <Show when={props.shouldHideAiDisclaimer !== true}>
                                <p class="uf-described-ai body-sm">
                                  <Icon name="ai" />
                                  <span>summarized by AI</span>
                                </p>
                              </Show>
                            </div>
                            <div class="uf-rich-text uf-described-copy body-md">
                              <RichText doc={props.chartText} />
                            </div>
                            <Show when={sections().length > 0}>
                              <div class="uf-described-sections">
                                <For each={sections()}>
                                  {(section) => (
                                    <div>
                                      <p class="uf-described-section-head body-sm">{section.header}</p>
                                      <div class="uf-rich-text uf-described-copy body-md">
                                        <RichText doc={htmlDoc(section.text) as RichTextValue} />
                                      </div>
                                    </div>
                                  )}
                                </For>
                              </div>
                            </Show>
                          </div>
                        </div>
                      </div>
                    </div>
                  </dialog>
                </Show>
                <Sources sources={uniqueSources(props.sources)} />
              </div>
              <Icon name="usafacts-logo-basic" class="uf-chart-mark" />
            </div>
          </figcaption>
        </div>
      </ChartContext>
    </figure>
    </div>
  );
}
