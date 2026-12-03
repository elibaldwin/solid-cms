import { editable, isEditing } from "@cms/solid/edit";
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { publicHref } from "../../links";
import { Icon } from "../../icons/Icon";
import { ArrowButton, useTrack } from "../layout/track";
import { dayOf, formatDate, LONG } from "../../dates";
import { LayoutGrid } from "../layout/LayoutGrid";

interface Item {
  title?: string;
  url?: string;
  date?: string;
}

interface Card {
  headline?: string;
  items?: Item[];
}

/** "October 5, 2026", as the live site writes an item's date. */
export const itemDate = (date: string | undefined): string | undefined => formatDate(date, LONG);

type Track = ReturnType<typeof useTrack>;

/** The title, and from md the buttons that step the row; in a fold's summary, pressing one doesn't fold it. */
function Bar(props: { title?: string; caret: boolean; track: Track }) {
  return (
    <div class="uf-archive-bar">
      <h2 class="uf-archive-title display-3">
        <Show when={props.caret}>
          <Icon name="arrow-up-22" class="uf-archive-caret" />
        </Show>
        <span data-cms-edit={editable("title")}>{props.title}</span>
      </h2>
      <div class="uf-archive-steps" onClick={(event) => event.preventDefault()}>
        <ArrowButton direction="left" label="Previous newsletter archive" size="small" disabled={!props.track.canPrev()} onClick={() => props.track.turn(-1)} />
        <ArrowButton direction="right" label="Next newsletter archive" size="small" disabled={!props.track.canNext()} onClick={() => props.track.turn(1)} />
      </div>
    </div>
  );
}

function Cards(props: { cards: Card[]; track: Track }) {
  return (
    <LayoutGrid class="uf-archive-body">
      <ul class="uf-archive-row" ref={props.track.ref}>
        <For each={props.cards}>
          {(card, index) => (
            <li class="uf-archive-card">
              <h3 class="uf-archive-headline display-4" data-cms-edit={editable(`cards.${index()}.headline`)}>
                {card.headline}
              </h3>
              <For each={card.items ?? []}>
                {(item, at) => {
                  const inner = (): JSX.Element => (
                    <>
                      <Show when={itemDate(item.date)}>{(date) => <time class="uf-archive-date eyebrow" datetime={dayOf(item.date)}>{date()}</time>}</Show>
                      <span data-cms-edit={editable(`cards.${index()}.items.${at()}.title`)}>{item.title}</span>
                      <Icon name="arrow-right-16" class="uf-archive-arrow" />
                    </>
                  );
                  return (
                    <Show when={publicHref(item.url)} fallback={<span class="uf-archive-item body-md">{inner()}</span>}>
                      {(href) => (
                        <a class="uf-archive-item uf-list-link body-md" href={publicHref(href())}>
                          {inner()}
                        </a>
                      )}
                    </Show>
                  );
                }}
              </For>
            </li>
          )}
        </For>
      </ul>
    </LayoutGrid>
  );
}

/**
 * A newsletter's past issues by month, or past reports by year: a card for each, side by side in a row that scrolls.
 * With its arrow, the title folds the cards away and opens them again, with no script. From md, two buttons at the end
 * of the title row step the row by the cards in view (SIGNUP-2); on a phone it scrolls and snaps by touch.
 */
export default function Archive(props: { title?: string; showArrow?: boolean; showLine?: boolean; defaultState?: string; cards?: Card[]; id?: string; class?: string }) {
  const cards = () => props.cards ?? [];
  const track = useTrack();
  return (
    <section id={props.id} class={["uf-archive", props.class]} data-line={props.showLine ? "" : undefined}>
      <Show
        when={props.showArrow}
        fallback={
          <>
            <LayoutGrid class="uf-archive-head">
              <Bar title={props.title} caret={false} track={track} />
            </LayoutGrid>
            <Cards cards={cards()} track={track} />
          </>
        }
      >
        <details class="uf-archive-fold" open={props.defaultState === "expanded" || isEditing() || undefined}>
          <LayoutGrid as="summary" class="uf-archive-head" onClick={(event) => isEditing() && event.preventDefault()}>
            <Bar title={props.title} caret track={track} />
          </LayoutGrid>
          <Cards cards={cards()} track={track} />
        </details>
      </Show>
    </section>
  );
}
