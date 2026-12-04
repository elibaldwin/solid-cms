import { editable, isEditing } from "@cms/solid/edit";
import { RichText, type RichTextValue } from "@cms/solid/richtext";
import { createMemo, createUniqueId, For, Show } from "solid-js";
import { PageCards, shown, tagsOf, tileOf, type PageCard } from "../page-cards";
import { publicHref } from "../../../shared/links";

interface Category {
  id?: string;
  name?: unknown;
  url?: unknown;
  indexPageFilters?: unknown;
  indexPageFilterSlugs?: unknown;
}

/** The placeholder category, which live never offers as a topic. */
const INTERNAL = "_internal_use_only_";
const internal = (category: Category) => typeof category.name === "string" && category.name.toLowerCase().includes(INTERNAL);
/** A page's own categories, by id. */
const categoriesOf = (card: PageCard) => [(card as { category?: { id?: string } | null }).category?.id, (card as { secondaryCategory?: { id?: string } | null }).secondaryCategory?.id];

const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((each): each is string => typeof each === "string") : []);

/** The filter buttons a list can draw: CSS shows and hides by number, up to this many. */
const MAX_FILTERS = 12;
const GAPS = new Set(["XXS", "XS", "S", "M", "L"]);

/**
 * Pages in a category (REL-2): pages of the chosen types whose category or secondary category is the block's, newest
 * first, from the query in the page's statement, as article cards, arrow cards or rows. The category's topics are
 * buttons that narrow the list to the pages tagged with one, among those the query returned, with no script; a topic
 * none of them has isn't offered. With other categories, it lists the pages of every one of them; when two or more are
 * real topics (not the placeholder), the buttons are those categories instead, and there is no See all, as live's
 * RelatedPagesByCategories. The live site finds them with a search service and pages through more.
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
  otherCategories?: readonly { categoryData?: Category | null }[];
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
  // The block's categories, once each; the real ones before the placeholder, as live orders them.
  const categories = createMemo(() => {
    const all = [props.category, ...(props.otherCategories ?? []).map((other) => other.categoryData)].filter((each): each is Category => !!each?.id);
    const once = all.filter((each, index) => all.findIndex((other) => other.id === each.id) === index);
    return [...once.filter((each) => !internal(each)), ...once.filter(internal)];
  });
  const byCategory = () => categories().filter((each) => !internal(each)).length > 1;
  const main = () => categories()[0] ?? props.category;
  // A topic by its slug, matched against the pages' tags; or, with two or more real categories, a category by its id,
  // matched against the pages' categories. Only those some page here has are offered.
  const filters = createMemo(() => {
    const offered = byCategory()
      ? categories()
          .filter((each) => !internal(each))
          .slice(0, MAX_FILTERS)
          .map((each) => ({ name: String(each.name), slug: each.id!, has: (card: PageCard) => categoriesOf(card).includes(each.id) }))
      : (() => {
          const names = strings(main()?.indexPageFilters);
          const slugs = strings(main()?.indexPageFilterSlugs);
          return names.slice(0, MAX_FILTERS).map((name, index) => {
            const slug = slugs[index] || name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
            return { name, slug, has: (card: PageCard) => tagsOf(card).includes(slug) };
          });
        })();
    const found = offered.filter((filter) => cards().some(filter.has));
    return props.isFilterButtonsHidden || found.length < 2 ? [] : found;
  });
  const matching = (card: PageCard) => filters().flatMap((filter, index) => (filter.has(card) ? [index + 1] : []));
  const seeAll = () => {
    const button = props.seeAllButton;
    if (byCategory() || !button || button.isButtonHidden || !button.text?.trim()) return undefined;
    const url = typeof main()?.url === "string" ? (main()!.url as string) : undefined;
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
