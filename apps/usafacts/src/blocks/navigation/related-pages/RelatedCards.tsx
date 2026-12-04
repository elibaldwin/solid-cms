import { For, Show } from "solid-js";
import { cardLine, Thumb, type PageCard, CardTitle } from "../page-cards";

export interface Card extends PageCard {
  id: string;
}

/** Each related page as a card: its image, its title, and under it an article's date or an answer's cadence, as live's. */
export default function RelatedCards(props: { cards: readonly Card[] }) {
  return (
    <ul class="uf-cards">
      <For each={props.cards}>
        {(card) => (
          <li>
            <a class="uf-card" href={card.path}>
              <Thumb card={card} class="uf-card-thumb" sizes="6.25rem" imageClass="uf-card-image" />
              <span class="uf-card-text">
                <span class="uf-card-title display-4"><CardTitle card={card} /></span>
                <Show when={cardLine(card)}>{(line) => <span class="uf-card-line body-sm">{line()}</span>}</Show>
              </span>
            </a>
          </li>
        )}
      </For>
    </ul>
  );
}

/** The cards a related pages query found that have a title and a path. */
export const relatedCards = (pages: { items?: readonly unknown[] } | undefined) => ((pages?.items ?? []) as Card[]).filter((card) => card.title && card.path);
