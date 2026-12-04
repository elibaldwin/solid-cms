import { editable } from "@cms/solid/edit";
import { Image, type ImageAsset } from "@cms/solid/image";
import { Show } from "solid-js";
import { ChartIsland } from "../../../pageIslands";
import { isDrawable, type PickedChart } from "../../charts/featured";
import { Arrow } from "../../../components/newsletter/newsletter";
import { LayoutGrid } from "../../layout/layout-grid/LayoutGrid";

interface Page {
  title?: string;
  path?: string;
  description?: string;
}

type Chart = PickedChart & { title?: string };

/**
 * An article in the spotlight (REL-3), read through its reference: its title and description as they are now, unless
 * the block sets its own, and beside them the chart it picked, drawn live and scaled into the pane as live's is, else
 * its own picture (SPOT-1). The whole card is one link.
 */
export default function SpotlightArticle(props: { page?: unknown; chart?: unknown; title?: string; description?: string; chartTitle?: string; chartImage?: ImageAsset; id?: string; class?: string }) {
  const page = () => props.page as Page | undefined;
  const chart = () => props.chart as Chart | undefined;
  const title = () => props.title?.trim() || page()?.title;
  const description = () => props.description?.trim() || page()?.description;
  const caption = () => props.chartTitle?.trim() || chart()?.title?.trim();

  return (
    <LayoutGrid id={props.id} class="uf-spotlight">
      {/* The block is measured by its link, where live's attributes are (FID-3). */}
      <a class={["uf-spotlight-link", props.class]} href={page()?.path || undefined} data-fid-box="">
        <span class="uf-spotlight-grid">
          <span class="uf-spotlight-text">
            <span class="uf-spotlight-words">
              <Show when={title()}>
                <span class="uf-spotlight-title display-2" role="heading" aria-level="3" data-cms-edit={props.title?.trim() ? editable("title") : undefined}>
                  {title()}
                </span>
              </Show>
              <Show when={description()}>
                <span class="uf-spotlight-description body-lg" data-cms-edit={props.description?.trim() ? editable("description") : undefined}>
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
              <span class="uf-spotlight-caption body-sm">{caption()}</span>
            </Show>
            <Show when={isDrawable(chart()) && chart()} fallback={<Show when={props.chartImage}><Image class="uf-spotlight-image" asset={props.chartImage} alt="" sizes="(min-width: 64rem) 32rem, 100vw" /></Show>}>
              {(picked) => <ChartIsland chart={picked()} class="uf-spotlight-scaled" />}
            </Show>
          </span>
          <span class="uf-spotlight-arrow uf-spotlight-arrow-phone" aria-hidden="true">
            <Arrow />
          </span>
        </span>
      </a>
    </LayoutGrid>
  );
}
