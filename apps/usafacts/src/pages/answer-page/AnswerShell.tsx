import type { JSX } from "@solidjs/web";
import { createMemo, Match, Show, Switch } from "solid-js";
import AppearsIn from "./AppearsIn";
import Spacer from "../../blocks/layout/spacer/Spacer";
import PageSources from "../shared/PageSources";
import { ShellContext, type PageLink, type Shell } from "./shell";
import { settings } from "./settings";
import AgencyPickerTitle from "../../blocks/navigation/agency-picker-title/AgencyPickerTitle";
import AnyPickerTitle from "../../blocks/navigation/any-picker-title/AnyPickerTitle";
import { LayoutGrid } from "../../blocks/layout/layout-grid/LayoutGrid";
import GeoPickerTitle from "../../blocks/navigation/location-picker-title/GeoPickerTitle";
import TitleBanner, { type PageBanner } from "../shared/TitleBanner";
import { assetOf } from "../../shared/asset";
import RelatedCards, { relatedCards } from "../../blocks/navigation/related-pages/RelatedCards";
import { part } from "../../measuring/fidelity";

type Datasets = { dataset?: { lastRetrieved?: string } }[] | undefined;

/** The page's own update date, else its newest dataset's. */
function updatedOf(fields: Record<string, unknown>): string | undefined {
  if (typeof fields.customUpdatedTimestamp === "string" && fields.customUpdatedTimestamp) return fields.customUpdatedTimestamp;
  const dates = ((fields.datasets as Datasets) ?? []).map((entry) => entry?.dataset?.lastRetrieved).filter((date): date is string => typeof date === "string" && !Number.isNaN(Date.parse(date)));
  return dates.sort((a, b) => Date.parse(b) - Date.parse(a))[0];
}

const link = (value: unknown): PageLink | undefined => {
  const entry = value as { name?: string; url?: string } | undefined;
  return entry?.name && entry.url ? { title: entry.name, url: entry.url } : undefined;
};

type Stored = { type?: string; slots?: Record<string, readonly Stored[]> };
/**
 * Whether the blocks hold a RelatedPages block where live's route looks for one: through every block's children and an
 * A/B test's control, but not inside Columns or an A/B test's variant.
 */
export function holdsRelatedPages(blocks: readonly unknown[] | undefined): boolean {
  return (blocks as readonly Stored[] | undefined ?? []).some((block) => {
    if (block?.type === "RelatedPages") return true;
    if (block?.type === "Columns") return false;
    const slots = block?.type === "ABTestWrapper" ? { control: block.slots?.control ?? [] } : (block?.slots ?? {});
    return Object.values(slots).some((children) => holdsRelatedPages(children));
  });
}

type Guides = { items?: { title?: string; shortTitle?: string; path?: string }[] } | undefined;

/**
 * An answer page (SHELL-2) or an explainer (SHELL-3): the banner from the page's fields with the title and its picker
 * (GRID-6), the page's blocks on the layout grid with the first update status beside them from lg up, then the guides
 * that include it and the page's sources. It follows the page as it is edited.
 */
export default function AnswerShell(props: { fields: Record<string, unknown>; queries?: Readonly<Record<string, unknown>>; blocks?: readonly unknown[]; explainer?: boolean; children: JSX.Element }) {
  const trail = createMemo(() => {
    const guide = settings.parentGuides() ? ((props.queries?.parents as Guides)?.items ?? []).find((each) => each.shortTitle && each.path) : undefined;
    return [link(props.fields.category), guide ? { title: guide.shortTitle!, url: guide.path! } : undefined].filter((each): each is PageLink => each !== undefined);
  });
  const shell: Shell = {
    get title() {
      return typeof props.fields.title === "string" ? props.fields.title : "";
    },
    get titleHtml() {
      return typeof props.fields.titleHtml === "string" ? props.fields.titleHtml : undefined;
    },
    get trail() {
      return trail();
    },
    get updated() {
      return updatedOf(props.fields);
    },
  };
  // A page's nested image field holds { asset }, where the title block's prop held the asset itself.
  const banner = (): PageBanner | undefined => {
    const value = props.fields.pageBanner as { pageBannerTheme?: string; pageBannerIcon?: unknown } | undefined;
    return value ? { pageBannerTheme: value.pageBannerTheme, pageBannerIcon: assetOf(value.pageBannerIcon) } : undefined;
  };
  const keepExploring = () => relatedCards(props.queries?.keepExploring as { items?: readonly unknown[] } | undefined);
  const bannered = () => Boolean(banner()?.pageBannerTheme || banner()?.pageBannerIcon);
  // The title with its picker: the places that answer the question, or the explainer's agencies or other explainers.
  const title = () => (
    <Switch fallback={<GeoPickerTitle pageBanner={banner()} siblings={props.queries?.siblings} top={props.queries?.top} />}>
      <Match when={props.explainer && props.fields.titlePicker === "any"}>
        <AnyPickerTitle pageBanner={banner()} pickerType={typeof props.fields.pickerType === "string" ? props.fields.pickerType : undefined} options={props.queries?.pickerOptions} />
      </Match>
      <Match when={props.explainer && props.fields.titlePicker === "agency"}>
        <AgencyPickerTitle pageBanner={banner()} options={props.queries?.pickerOptions} />
      </Match>
      <Match when={props.explainer}>
        <TitleBanner pageBanner={banner()}>{shell.title}</TitleBanner>
      </Match>
    </Switch>
  );
  return (
    <ShellContext value={shell}>
      <article class="uf-answer" data-explainer={props.explainer ? "" : undefined}>
        <Show when={bannered()}>{title()}</Show>
        <LayoutGrid class="uf-answer-grid">
          {/* Without a banner the title is the body's heading. */}
          <Show when={!bannered()}>{title()}</Show>
          {props.children}
          {/* MORE-1: "Keep exploring" where the blocks hold no RelatedPages block, after an XL Spacer, as live's route adds it. */}
          <Show when={!holdsRelatedPages(props.blocks) && keepExploring().length > 0}>
            <Spacer size="XL" />
            <section class="uf-related uf-keep-exploring" aria-label="Keep exploring" {...part("keep-exploring")}>
              <h2 class="uf-related-title display-2">Keep exploring</h2>
              <RelatedCards cards={keepExploring()} />
            </section>
          </Show>
          {/* As live's answer page (client-page.tsx): an XL Spacer after the blocks, ahead of the guides it appears in. */}
          <Show when={!props.explainer}>
            <Spacer size="XL" />
          </Show>
          <Show when={settings.parentGuides()}>
            <AppearsIn guides={props.queries?.parents} />
          </Show>
        </LayoutGrid>
        <PageSources datasets={props.fields.datasets} methodology={typeof props.fields.methodology === "string" ? props.fields.methodology : undefined} ai={props.fields.hasLlmGeneratedContent === true} />
      </article>
    </ShellContext>
  );
}
