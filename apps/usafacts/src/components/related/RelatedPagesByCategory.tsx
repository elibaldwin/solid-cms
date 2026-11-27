import { editable, isEditing } from "@cms/solid/edit";
import { RichText, type RichTextValue } from "@cms/solid/richtext";
import { createMemo, createUniqueId, For, Show } from "solid-js";
import { PageCards, shown, tagsOf, tileOf, type PageCard } from "./cards";
import { publicHref } from "../../links";

interface Category {
  name?: unknown;
  url?: unknown;
  indexPageFilters?: unknown;
  indexPageFilterSlugs?: unknown;
}

const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((each): each is string => typeof each === "string") : []);

/** The filter buttons a list can draw: CSS shows and hides by number, up to this many. */
const MAX_FILTERS = 12;
const GAPS = new Set(["XXS", "XS", "S", "M", "L"]);

/**
 * Pages in a category (REL-2): pages of the chosen types whose category or secondary category is the block's, newest
 * first, from the query in the page's statement, as article cards, arrow cards or rows. The category's topics are
 * buttons that narrow the list to the pages tagged with one, among those the query returned, with no script; a topic
 * none of them has isn't offered. The live site finds them with a search service and pages through more.
 */
export default function RelatedPagesByCategory(props: {
  isHeaderHidden?: boolean;
  isFilterButtonsHidden?: boolean;
  isAlphaSort?: boolean;
  tileType?: string;
  headline?: RichTextValue;
  subheading?: RichTextValue;
  headerSpacing?: string;
  category?: Category;
  isMobileCarousel?: boolean;
  seeAllButton?: { isButtonHidden?: boolean; text?: string; url?: string };
  pages?: unknown;
  id?: string;
  class?: string;
}) {
  const group = createUniqueId();
  const cards = createMemo(() => {
    const list = shown(props.pages);
    return props.isAlphaSort ? [...list].sort((a, b) => (a.title ?? "").localeCompare(b.title ?? "", "en", { sensitivity: "base" })) : list;
  });
  // A topic by its slug, matched against the pages' tags; only topics some page here has are offered.
  const filters = createMemo(() => {
    const names = strings(props.category?.indexPageFilters);
    const slugs = strings(props.category?.indexPageFilterSlugs);
    const offered = names.slice(0, MAX_FILTERS).map((name, index) => ({ name, slug: slugs[index] || name.toLowerCase().replace(/[^a-z0-9]+/g, "-") }));
    const found = offered.filter((filter) => cards().some((card) => tagsOf(card).includes(filter.slug)));
    return props.isFilterButtonsHidden || found.length < 2 ? [] : found;
  });
  const matching = (card: PageCard) => filters().flatMap((filter, index) => (tagsOf(card).includes(filter.slug) ? [index + 1] : []));
  const seeAll = () => {
    const button = props.seeAllButton;
    if (!button || button.isButtonHidden || !button.text?.trim()) return undefined;
    const url = typeof props.category?.url === "string" ? props.category.url : undefined;
    return { text: button.text, url: button.url?.trim() || (url ? `${url.replace(/\/?$/, "/")}index/` : undefined) };
  };
  return (
    <Show
      when={props.category && cards().length > 0}
      fallback={
        <Show when={isEditing()}>
          <p id={props.id} class="uf-note body-sm">
            {props.category ? "No pages in this category match yet." : "Choose a category to list its pages."}
          </p>
        </Show>
      }
    >
      <section id={props.id} class={["uf-index", props.class]}>
        <Show when={!props.isHeaderHidden && props.headline}>
          <div class="uf-index-header" data-gap={GAPS.has(props.headerSpacing ?? "") ? props.headerSpacing : undefined}>
            <div class="uf-index-headline uf-rich-text" data-cms-edit={editable("headline")}>
              <RichText doc={props.headline} />
            </div>
            <Show when={props.subheading}>
              <div class="uf-index-subheading uf-rich-text body-lg" data-cms-edit={editable("subheading")}>
                <RichText doc={props.subheading} />
              </div>
            </Show>
          </div>
        </Show>
        <Show when={filters().length > 0}>
          <fieldset class="uf-filters">
            <legend class="uf-visually-hidden">Show pages about</legend>
            <label class="uf-filter">
              <input type="radio" name={group} value="" checked class="uf-visually-hidden" />
              All
            </label>
            <For each={filters()}>
              {(filter) => (
                <label class="uf-filter">
                  <input type="radio" name={group} value={filter.slug} class="uf-visually-hidden" />
                  {filter.name}
                </label>
              )}
            </For>
          </fieldset>
        </Show>
        <PageCards cards={cards()} tile={tileOf(props.tileType)} carousel={props.isMobileCarousel} filters={filters().length > 0 ? matching : undefined} />
        <Show when={seeAll()}>
          {(button) => (
            <a class="uf-btn uf-index-all" data-look="outline" href={publicHref(button().url)}>
              {button().text}
            </a>
          )}
        </Show>
      </section>
    </Show>
  );
}
