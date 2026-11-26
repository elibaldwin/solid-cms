import { editable } from "@cms/solid/edit";
import { Image, type ImageAsset } from "@cms/solid/image";
import { Show } from "solid-js";
import { Arrow } from "../newsletter/newsletter";

interface Page {
  title?: string;
  path?: string;
  description?: string;
}

interface Chart {
  kind?: string;
  title?: string;
  embedScript?: string;
}

/** The picture a Datawrapper chart's stored code names for readers without script. */
const datawrapperImage = (chart: Chart | undefined) => (chart?.kind === "datawrapper" ? /<img[^>]*\ssrc="(https:\/\/datawrapper\.dwcdn\.net\/[\w/.-]+\.png)"/.exec(chart.embedScript ?? "")?.[1] : undefined);

/**
 * An article in the spotlight (REL-3), read through its reference: its title and description as they are now, unless
 * the block sets its own, and the chart it picked beside them, as a picture. The whole card is one link.
 */
export default function SpotlightArticle(props: { page?: unknown; chart?: unknown; title?: string; description?: string; chartTitle?: string; chartImage?: ImageAsset; id?: string; class?: string }) {
  const page = () => props.page as Page | undefined;
  const chart = () => props.chart as Chart | undefined;
  const title = () => props.title?.trim() || page()?.title;
  const description = () => props.description?.trim() || page()?.description;
  const caption = () => props.chartTitle?.trim() || chart()?.title?.trim();

  return (
    <div id={props.id} class={["uf-spotlight uf-layout", props.class]}>
      <div class="uf-layout-grid">
        {/* The block is measured by its link, where live's attributes are (FID-3). */}
        <a class="uf-spotlight-link" href={page()?.path || undefined} data-fid-box="">
          <span class="uf-spotlight-text">
            <span class="uf-spotlight-words">
              <Show when={title()}>
                <span class="uf-spotlight-title" role="heading" aria-level="3" data-cms-edit={props.title?.trim() ? editable("title") : undefined}>
                  {title()}
                </span>
              </Show>
              <Show when={description()}>
                <span class="uf-spotlight-description" data-cms-edit={props.description?.trim() ? editable("description") : undefined}>
                  {description()}
                </span>
              </Show>
            </span>
            <span class="uf-spotlight-arrow" aria-hidden="true">
              <Arrow />
            </span>
          </span>
          <span class="uf-spotlight-chart">
            <Show when={caption()}>
              <span class="uf-spotlight-caption">{caption()}</span>
            </Show>
            <Show when={props.chartImage} fallback={<Show when={datawrapperImage(chart())}>{(url) => <img class="uf-spotlight-image" src={url()} alt="" loading="lazy" />}</Show>}>
              <Image class="uf-spotlight-image" asset={props.chartImage} alt="" sizes="(min-width: 64rem) 32rem, 100vw" />
            </Show>
          </span>
          <span class="uf-spotlight-arrow uf-spotlight-arrow-phone" aria-hidden="true">
            <Arrow />
          </span>
        </a>
      </div>
    </div>
  );
}
