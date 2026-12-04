import { editable } from "@cms/solid/edit";
import { Show } from "solid-js";
import type { SkeletonHeight } from "../../components/answer/flourish";
import Sources, { uniqueSources } from "../../components/answer/Sources";
import FlourishFrame from "../../components/charts/FlourishFrame";
import { part } from "../../measuring/fidelity";
import { VIZ_HEADER_SCRIPT } from "./viz-header";
import { GridItem } from "../../blocks/layout/grid-item/GridItem";
import { LayoutGrid } from "../../blocks/layout/layout-grid/LayoutGrid";

export interface VizBannerFields {
  header?: { backgroundColor?: string; bottomDivider?: { showOnMobileTablet?: boolean; showOnDesktop?: boolean; desktopWidth?: string }; bottomPadding?: { mobile?: string; desktopAndTablet?: string } };
  heroViz?: { show?: boolean; flourishId?: number; fitEightColumnsWide?: boolean; title?: string; subtitle?: string; footnote?: string; sources?: unknown; insetPadding?: boolean; skeletonHeight?: SkeletonHeight };
}

/**
 * A viz lab page's banner (SHELL-4): "The Viz Lab", the headline and summary centered, then the hero chart when there is
 * one, through Flourish's public embed. Grey behind it with a hero chart, or when the page asks.
 */
/** A length the content wrote, as live reads it: a bare number is pixels, and anything that isn't a length is nothing. */
const lengthOf = (value: string | undefined) => {
  const given = value?.trim();
  if (!given) return undefined;
  if (/^\d+(\.\d+)?$/.test(given)) return `${Number(given)}px`;
  return /^\d+(\.\d+)?(px|rem|em|%|vh|vw)$/.test(given) ? given : undefined;
};

export default function VizBanner(props: { title: string; description?: string; viz?: VizBannerFields }) {
  const hero = () => (props.viz?.heroViz?.show && props.viz.heroViz.flourishId ? props.viz.heroViz : undefined);
  const divider = () => props.viz?.header?.bottomDivider;
  // The content's own space below the headline, as live's header bottomPadding: on a phone, and from a tablet up.
  const bottom = () => {
    const padding = props.viz?.header?.bottomPadding;
    const out: Record<string, string> = {};
    const mobile = lengthOf(padding?.mobile);
    const wide = lengthOf(padding?.desktopAndTablet);
    if (mobile) out["--uf-viz-pb-phone"] = mobile;
    if (wide) out["--uf-viz-pb-wide"] = wide;
    return Object.keys(out).length > 0 ? out : undefined;
  };
  return (
    <div class="uf-viz-banner" {...part("banner")} data-grey={hero() || props.viz?.header?.backgroundColor === "grey" ? "" : undefined}>
      <LayoutGrid>
        <GridItem class="uf-viz-banner-head" style={bottom()}>
          <a class="uf-viz-lab-tag eyebrow" href="/the-viz-lab">
            THE VIZ LAB
          </a>
          <h1 class="uf-viz-banner-title" data-cms-edit={editable("title")}>
            {props.title}
          </h1>
          <Show when={props.description}>
            <p class="uf-viz-banner-summary display-3" data-cms-edit={editable("description")}>
              {props.description}
            </p>
          </Show>
        </GridItem>
      </LayoutGrid>
      <Show when={hero() || props.viz?.header?.backgroundColor === "grey"}>
        {/* oxlint-disable-next-line solid/no-innerhtml -- the app's own script, as the header's (ANIM-3). */}
        <script innerHTML={VIZ_HEADER_SCRIPT} />
      </Show>
      <Show when={hero()}>
        {(viz) => (
          <LayoutGrid>
            <GridItem>
              <hr
                class="uf-divider uf-viz-banner-divider"
                data-phone={divider()?.showOnMobileTablet ? "" : undefined}
                data-desktop={divider()?.showOnDesktop ? "" : undefined}
                data-width={divider()?.desktopWidth === "8 columns" ? "8" : "12"}
              />
              <figure class="uf-chart" data-width={viz().fitEightColumnsWide === false ? "full-12" : "full-8"} data-inset={viz().insetPadding ? "" : undefined}>
                <div class="uf-chart-inner">
                  <Show when={viz().title || viz().subtitle}>
                    <div class="uf-chart-head">
                      <Show when={viz().title}>
                        <h2 class="uf-chart-title display-3" data-cms-edit={editable("vizBanner.heroViz.title")}>
                          {viz().title}
                        </h2>
                      </Show>
                      <Show when={viz().subtitle}>
                        <p class="uf-chart-subtitle" data-cms-edit={editable("vizBanner.heroViz.subtitle")}>
                          {viz().subtitle}
                        </p>
                      </Show>
                    </div>
                  </Show>
                  <div class="uf-chart-body">
                    <FlourishFrame flourishId={viz().flourishId} skeletonHeight={viz().skeletonHeight} title={viz().title || props.title} started />
                  </div>
                  <figcaption class="uf-chart-foot">
                    <Show when={viz().footnote}>
                      <p class="uf-chart-footnote body-sm" data-cms-edit={editable("vizBanner.heroViz.footnote")}>
                        {viz().footnote}
                      </p>
                    </Show>
                    <Sources sources={uniqueSources(viz().sources)} />
                  </figcaption>
                </div>
              </figure>
            </GridItem>
          </LayoutGrid>
        )}
      </Show>
    </div>
  );
}
