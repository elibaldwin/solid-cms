import { Image, type ImageAsset } from "@cms/solid/image";
import { For, Show } from "solid-js";

export interface Card {
  id: string;
  title?: string;
  path?: string;
  articleCardImage?: ImageAsset;
}

/** Each related page as a card: its image and title. */
export default function RelatedCards(props: { cards: readonly Card[] }) {
  return (
    <ul class="uf-cards">
      <For each={props.cards}>
        {(card) => (
          <li>
            <a class="uf-card" href={card.path}>
              <span class="uf-card-thumb" aria-hidden="true">
                <Show when={card.articleCardImage?.url} fallback={<span class="uf-card-mark">USAFacts</span>}>
                  <Image asset={card.articleCardImage} alt="" ratio="1:1" sizes="6.25rem" class="uf-card-image" />
                </Show>
              </span>
              <span class="uf-card-title">{card.title}</span>
            </a>
          </li>
        )}
      </For>
    </ul>
  );
}

/** The cards a related pages query found that have a title and a path. */
export const relatedCards = (pages: { items?: readonly unknown[] } | undefined) => ((pages?.items ?? []) as Card[]).filter((card) => card.title && card.path);
