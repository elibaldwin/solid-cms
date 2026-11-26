import { For } from "solid-js";
import { Thumb } from "./cards";

export interface Card {
  id: string;
  title?: string;
  path?: string;
  articleCardImage?: unknown;
}

/** Each related page as a card: its image and title. */
export default function RelatedCards(props: { cards: readonly Card[] }) {
  return (
    <ul class="uf-cards">
      <For each={props.cards}>
        {(card) => (
          <li>
            <a class="uf-card" href={card.path}>
              <Thumb card={card} class="uf-card-thumb" sizes="6.25rem" imageClass="uf-card-image" />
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
