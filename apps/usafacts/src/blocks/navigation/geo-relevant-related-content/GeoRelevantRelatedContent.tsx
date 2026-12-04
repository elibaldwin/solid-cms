import { editable, isEditing } from "@cms/solid/edit";
import { Image, type ImageAsset } from "@cms/solid/image";
import { RichText, type RichTextValue } from "@cms/solid/richtext";
import type { JSX } from "@solidjs/web";
import { createMemo, createUniqueId, For, Show } from "solid-js";
import { shown, type PageCard } from "../page-cards";
import { PLACE, placeText } from "../../../shared/place-text";

interface Tab {
  tabLabel?: string;
  featuredImageUrl?: ImageAsset;
  cards?: readonly { url?: string; updatedCadenceOverride?: RichTextValue }[];
}

/** An address as a page's path: without the site's origin, a query or a closing slash. */
const pathOf = (url: string | undefined) =>
  url
    ?.trim()
    .replace(/^https?:\/\/[^/]+/, "")
    .replace(/[?#].*$/, "")
    .replace(/(.)\/+$/, "$1") || undefined;

/** The topics the stylesheet can switch between. */
const MOST_TOPICS = 12;

/**
 * What the data answers in a place, by topic: the topics as buttons that switch with no script, each with its image and
 * its pages as cards, read in the page's statement by their addresses (REL-2). It is drawn for a reader with no known
 * location (QUIET-3): the place is the US, so the cards link to the addresses as written, and the list of places from
 * the uploaded file isn't offered.
 */
export default function GeoRelevantRelatedContent(props: { prePickerTitle?: string; postPickerTitle?: string; tabs?: readonly Tab[]; pages?: unknown; id?: string; class?: string; children?: JSX.Element }) {
  const group = createUniqueId();
  const tabs = createMemo(() => {
    const found = shown(props.pages);
    return (props.tabs ?? []).flatMap((tab, index) => {
      const cards = (tab?.cards ?? []).flatMap((card) => {
        const path = pathOf(card?.url);
        const page = path ? found.find((each) => pathOf(each.path) === path) : undefined;
        return page ? [{ page, cadence: card.updatedCadenceOverride }] : [];
      });
      return tab?.tabLabel?.trim() && (cards.length > 0 || isEditing()) ? [{ index, label: tab.tabLabel.trim(), image: tab.featuredImageUrl, cards }] : [];
    });
  });
  const shownTabs = () => tabs().slice(0, MOST_TOPICS);
  const before = () => placeText(props.prePickerTitle ?? "What the data helps answer in ", PLACE);
  const after = () => placeText(props.postPickerTitle, PLACE);
  return (
    <Show
      when={tabs().length > 0}
      fallback={
        <Show when={isEditing()}>
          <p id={props.id} class="uf-note body-sm">
            Add a topic with the addresses of its pages.
          </p>
        </Show>
      }
    >
      <section id={props.id} class={["uf-geo-related", props.class]}>
        {/* Each list follows the topics in order, and shows the one at the checked topic's place (geo-related.css). */}
        <div class="uf-geo-related-leads">
          <For each={shownTabs()}>
            {(tab) => (
              <div class="uf-geo-related-lead">
                <Show when={tab.image}>
                  <div class="uf-geo-related-image">
                    <Image asset={tab.image} alt="" ratio="1:1" sizes="190px" />
                  </div>
                </Show>
              </div>
            )}
          </For>
        </div>
        <h2 class="uf-geo-related-title display-1">
          <span data-cms-edit={editable("prePickerTitle")}>{before().trim()}</span> <span class="uf-geo-related-place">the US</span>
          <Show when={after().trim()}>
            <span data-cms-edit={editable("postPickerTitle")}>{after()}</span>
          </Show>
        </h2>
        <div class="uf-geo-related-tabs">
          <For each={shownTabs()}>
            {(tab, at) => (
              <label class="uf-geo-related-tab body-sm">
                <input type="radio" name={group} value={String(tab.index)} checked={at() === 0} class="uf-visually-hidden" />
                {tab.label}
              </label>
            )}
          </For>
        </div>
        <Show when={isEditing() && tabs().length > MOST_TOPICS}>
          <p class="uf-note body-sm">Only the first {MOST_TOPICS} topics are shown.</p>
        </Show>
        <div class="uf-geo-related-panels">
          <For each={shownTabs()}>
            {(tab) => (
              <div class="uf-geo-related-panel">
                <Show when={tab.image}>
                  <div class="uf-geo-related-image" data-wide="">
                    <Image asset={tab.image} alt="" ratio="1:1" sizes="300px" />
                  </div>
                </Show>
                <Show when={tab.cards.length > 0} fallback={<p class="uf-note body-sm">None of this topic's addresses is a page here yet.</p>}>
                  <ul class="uf-geo-related-cards">
                    <For each={tab.cards}>
                      {(card) => (
                        <li>
                          <a class="uf-geo-related-card" href={card.page.path}>
                            <span class="uf-geo-related-card-title display-4">{(card.page as PageCard).title}</span>
                            <Show when={card.cadence?.content?.length}>
                              <span class="uf-rich-text uf-geo-related-cadence headlines-s">
                                <RichText doc={card.cadence} />
                              </span>
                            </Show>
                          </a>
                        </li>
                      )}
                    </For>
                  </ul>
                </Show>
              </div>
            )}
          </For>
        </div>
        {props.children}
      </section>
    </Show>
  );
}
