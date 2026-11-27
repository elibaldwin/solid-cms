import { editable, isEditing } from "@cms/solid/edit";
import { createMemo, createUniqueId, For, Show } from "solid-js";
import { Arrow } from "../newsletter/newsletter";
import { Icon } from "../../icons/Icon";
import { listingDate, PageCards, shown, type PageCard } from "./cards";

const pathOf = (url: string | undefined) =>
  url
    ?.trim()
    .replace(/^https?:\/\/[^/]+/, "")
    .replace(/[?#].*$/, "")
    .replace(/(.)\/+$/, "$1") || undefined;

/**
 * The newest brand content (REL-2): articles in the brand content format for the chosen audiences and categories,
 * newest first, from the query in the page's statement, with a page picked by hand first. "See all" opens a sheet of
 * all of them, as a popover: no script. The live site's sections by category and "Load more" in the sheet aren't drawn.
 */
export default function RelatedPagesBrandArticles(props: {
  headline?: string;
  sheetTitle?: string;
  sheetDescription?: string;
  categories?: readonly string[];
  audience?: readonly string[];
  featuredUrl?: string;
  numberOfCards?: number;
  seeAllButton?: { isButtonHidden?: boolean; text?: string };
  legacy?: unknown;
  articles?: unknown;
  featured?: unknown;
  id?: string;
  class?: string;
}) {
  const sheet = createUniqueId();
  const count = () => Math.min(Math.max(Math.round(props.numberOfCards ?? 3) || 3, 1), 3);
  const pinned = createMemo(() => {
    const path = pathOf(props.featuredUrl);
    return path ? shown(props.featured).find((page) => pathOf(page.path) === path) : undefined;
  });
  const all = createMemo(() => shown(props.articles));
  const row = createMemo(() => {
    const first = pinned();
    return [...(first ? [first] : []), ...all().filter((page) => page.path !== first?.path)].slice(0, count());
  });
  const white = () => (props.legacy as { background?: string } | undefined)?.background === "White";
  const filtered = () => Boolean(props.categories?.length || props.audience?.length);
  const seeAll = () => !props.seeAllButton?.isButtonHidden && all().length > count();
  return (
    <Show
      when={filtered() && row().length > 0}
      fallback={
        <Show when={isEditing()}>
          <p id={props.id} class="uf-note body-sm">
            Choose an audience or a category for the brand content to list.
          </p>
        </Show>
      }
    >
      <section id={props.id} class={["uf-index uf-brand", props.class]}>
        <Show when={props.headline?.trim()}>
          <h2 class="uf-index-title display-2" data-cms-edit={editable("headline")}>
            {props.headline}
          </h2>
        </Show>
        <ul class="uf-card-lockup uf-brand-cards" data-columns={String(row().length)}>
          <For each={row()}>
            {(page) => <BrandCard page={page} featured={page === pinned()} white={white()} />}
          </For>
        </ul>
        <Show when={seeAll()}>
          {/* As live's (related-pages-brand-articles.constants.ts): an outline beside grey cards, filled white beside white ones. */}
          <button type="button" class="uf-btn uf-index-all" data-look={white() ? "white" : "outline"} popovertarget={sheet}>
            {props.seeAllButton?.text?.trim() || "See all"}
          </button>
          <div id={sheet} popover="auto" class="uf-sheet" aria-label={props.sheetTitle?.trim() || props.headline?.trim() || "Brand content"}>
            <div class="uf-sheet-bar">
              <button type="button" class="uf-modal-close" data-look="ring" popovertarget={sheet} popovertargetaction="hide" aria-label="Close">
                <Icon name="close-16" />
              </button>
            </div>
            <div class="uf-sheet-body">
              <h2 class="uf-sheet-title display-2">{props.sheetTitle?.trim() || props.headline?.trim() || "Brand content"}</h2>
              <p class="uf-sheet-description body-lg">{props.sheetDescription?.trim() || "Browse our latest brand content."}</p>
              <details class="uf-sheet-section" open>
                <summary class="display-4">
                  All articles
                  <Icon name="arrow-down-16" class="uf-sheet-section-caret" />
                </summary>
                <PageCards cards={all()} tile="Standard" />
              </details>
            </div>
          </div>
        </Show>
      </section>
    </Show>
  );
}

function BrandCard(props: { page: PageCard; featured: boolean; white: boolean }) {
  return (
    <li>
      <a class="uf-brand-card" href={props.page.path} data-white={props.white ? "" : undefined}>
        <span class="uf-brand-card-meta eyebrow">
          <Show when={listingDate(props.page.publishedTimestamp)}>{(date) => <span>{date()}</span>}</Show>
          <Show when={props.featured}>
            <span class="uf-brand-card-pill eyebrow-sm">Featured</span>
          </Show>
        </span>
        <span class="uf-brand-card-title display-4">{props.page.title}</span>
        <Show when={props.page.description?.trim()}>
          <span class="uf-brand-card-description body-md">{props.page.description}</span>
        </Show>
        <span class="uf-brand-card-arrow" aria-hidden="true">
          <Arrow />
        </span>
      </a>
    </li>
  );
}
