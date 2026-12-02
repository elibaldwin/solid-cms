import { Image } from "@cms/solid/image";
import { For, Match, Show, Switch } from "solid-js";
import { pictureOf, type PagePictures } from "./picture";
import { Arrow } from "../newsletter/newsletter";
import { Icon } from "../../icons/Icon";

/** A page as a related list's query returns it: what every page type has, and what only some do. */
export interface PageCard extends PagePictures {
  id?: string;
  type?: string;
  title?: string;
  path?: string;
  description?: string;
  contentFormat?: string;
  publishedTimestamp?: string;
  tags?: readonly string[] | null;
  categoryTags?: readonly string[] | null;
  /** An answer's or explainer's update status key (UPDATING_MONTHLY), from its update status block. */
  updateStatus?: string;
  /** An answer's place, which its title names by one of its names. */
  geoLocation?: { name?: string; displayName?: string; displayNameAbbreviated?: string; alternateNames?: readonly string[] | null } | null;
}

/**
 * A card's title, an answer's place in it as a chip with the location icon, as live's article card draws its
 * #page-selector span (article-card.module.css).
 */
export function CardTitle(props: { card: PageCard }) {
  const parts = () => {
    const title = props.card.title ?? "";
    const geo = props.card.type === "answer-page" ? props.card.geoLocation : undefined;
    // The place as the title names it: the longest of its names found there as a whole word.
    const names = [geo?.name, geo?.displayName, geo?.displayNameAbbreviated, ...(geo?.alternateNames ?? [])].map((name) => name?.trim()).filter((name): name is string => Boolean(name)).sort((a, b) => b.length - a.length);
    for (const place of names) {
      const at = title.search(new RegExp(`(?<![\\w])${place.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w])`));
      if (at >= 0) return { before: title.slice(0, at), place, after: title.slice(at + place.length) };
    }
    return undefined;
  };
  return (
    <Show when={parts()} fallback={props.card.title}>
      {(split) => (
        <>
          {split().before}
          <span class="uf-card-place">
            <Icon name="location-16" class="uf-card-place-icon" />
            {split().place}
          </span>
          {split().after}
        </>
      )}
    </Show>
  );
}

/** How a list says an answer's or explainer's data is updated (live's DATA_UPDATE_STATUS_MAP); one that isn't, says nothing. */
const CADENCE: Readonly<Record<string, string>> = {
  UPDATING_WEEKLY: "Updates weekly",
  UPDATING_MONTHLY: "Updates monthly",
  UPDATING_QUARTERLY: "Updates quarterly",
  UPDATING_ANNUALLY: "Updates annually",
  UPDATING_INTERMITTENTLY: "Updates intermittently",
};

/** A card's line under its title, as live's lists draw it: an article's date, an answer's or explainer's cadence, else either. */
export function cardLine(card: PageCard): string | undefined {
  const cadence = CADENCE[card.updateStatus ?? ""];
  if (card.type === "answer-page" || card.type === "explanser-page") return cadence;
  return listingDate(card.publishedTimestamp) ?? cadence;
}

export type Tile = "ArticleCard" | "ArrowCard" | "Standard";

/** The tile a list's stored name means: an article card unless it says otherwise, as on the live site. */
export const tileOf = (name: string | undefined): Tile => (name === "ArrowCard" || name === "Standard" ? name : "ArticleCard");

/** A page's tags, whichever field its type keeps them in. */
export const tagsOf = (card: PageCard): readonly string[] => [...(card.categoryTags ?? []), ...(card.tags ?? [])];

/** The pages a list can show: those with a title and an address. */
export const shown = (list: unknown): PageCard[] => (((list as { items?: unknown[] } | undefined)?.items ?? []) as PageCard[]).filter((card) => card.title && card.path);

const TYPES: Readonly<Record<string, string>> = { "answer-page": "Answer", "article-page": "Article", "explanser-page": "Explainer", "basic-page": "Page" };

/** "Mar 2, 2026", in UTC, as a listing dates an article. */
export function listingDate(date: string | undefined): string | undefined {
  if (!date) return undefined;
  const at = new Date(date);
  return Number.isNaN(at.getTime()) ? undefined : new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(at);
}

/**
 * The page's own picture, or the site's mark where it has none: every card that draws a page's image reads it here, as
 * the asset a query returns ({ asset }) or the image itself.
 */
export function Thumb(props: { card: PagePictures; class: string; sizes: string; imageClass?: string }) {
  return (
    <span class={props.class} aria-hidden="true" data-icon={pictureOf(props.card)?.icon ? "" : undefined}>
      <Show when={pictureOf(props.card)} fallback={<span class="uf-card-mark badge-text">USAFacts</span>}>
        {(picture) => <Image asset={picture().image} alt="" ratio="1:1" sizes={props.sizes} class={props.imageClass} />}
      </Show>
    </span>
  );
}

/**
 * Pages as a related list draws them: article cards in a grid (three across from lg, or rows that scroll sideways on a
 * phone), arrow cards, or the standard rows with a description. `filters` gives each card the filters it matches, by
 * number, for the list's filter buttons to show and hide it without a script.
 */
export function PageCards(props: { cards: readonly PageCard[]; tile: Tile; carousel?: boolean; filters?: (card: PageCard) => number[]; dated?: boolean }) {
  const matches = (card: PageCard) => props.filters?.(card).join(" ") || undefined;
  return (
    <Switch>
      <Match when={props.tile === "ArticleCard"}>
        <ul class="uf-article-cards" data-carousel={props.carousel ? "" : undefined}>
          <For each={props.cards}>
            {(card) => (
              <li class="uf-index-item" data-f={matches(card)}>
                <a class="uf-article-card" href={card.path}>
                  <Thumb card={card} class="uf-article-thumb" sizes="6.25rem" />
                  <span class="uf-article-text">
                    <span class="uf-article-title display-4"><CardTitle card={card} /></span>
                    <Show when={cardLine(card)}>{(line) => <span class="uf-article-date body-sm">{line()}</span>}</Show>
                  </span>
                </a>
              </li>
            )}
          </For>
        </ul>
      </Match>
      <Match when={props.tile === "ArrowCard"}>
        <ul class="uf-card-lockup uf-arrow-cards" data-columns="3">
          <For each={props.cards}>
            {(card) => (
              <li class="uf-index-item" data-f={matches(card)}>
                <a class="uf-basic-card" data-type="small" href={card.path}>
                  <div class="uf-basic-card-text">
                    <div class="uf-basic-card-title display-4">
                      <p>{card.title}</p>
                    </div>
                  </div>
                  <div class="uf-basic-card-foot" data-align="left">
                    <span class="uf-basic-card-arrow" aria-hidden="true">
                      <Arrow />
                    </span>
                  </div>
                </a>
              </li>
            )}
          </For>
        </ul>
      </Match>
      <Match when={props.tile === "Standard"}>
        <ul class="uf-page-items">
          <For each={props.cards}>
            {(card) => (
              <li class="uf-index-item" data-f={matches(card)}>
                <a class="uf-page-item uf-list-link" href={card.path}>
                  <Thumb card={card} class="uf-page-item-media" sizes="6.25rem" />
                  <span class="uf-page-item-text">
                    <span class="uf-page-item-title display-4">{card.title}</span>
                    <Show when={card.description?.trim()}>
                      <span class="uf-page-item-description body-md">{card.description}</span>
                    </Show>
                    <Show
                      when={props.dated}
                      fallback={
                        <span class="uf-page-item-meta eyebrow">
                          <Show when={TYPES[card.type ?? ""]}>{(type) => <span>{type()}</span>}</Show>
                          <Show when={card.type === "article-page" && listingDate(card.publishedTimestamp)}>{(date) => <span>{date()}</span>}</Show>
                        </span>
                      }
                    >
                      <Show when={cardLine(card)}>{(line) => <span class="uf-page-item-date body-sm">{line()}</span>}</Show>
                    </Show>
                  </span>
                </a>
              </li>
            )}
          </For>
        </ul>
      </Match>
    </Switch>
  );
}
