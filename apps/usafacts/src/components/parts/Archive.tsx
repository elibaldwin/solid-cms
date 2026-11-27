import { editable, isEditing } from "@cms/solid/edit";
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { publicHref } from "../../links";
import { Arrow } from "../newsletter/newsletter";
import { Icon } from "../../icons/Icon";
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

/** "October 5, 2026", as the live site writes an item's date, in UTC so the page reads the same everywhere. */
export function itemDate(date: string | undefined): string | undefined {
  if (!date) return undefined;
  const at = new Date(date);
  return Number.isNaN(at.getTime()) ? undefined : new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }).format(at);
}

function Title(props: { title?: string; caret: boolean }) {
  return (
    <h2 class="uf-archive-title display-3">
      <Show when={props.caret}>
        <Icon name="arrow-up-22" class="uf-archive-caret" />
      </Show>
      <span data-cms-edit={editable("title")}>{props.title}</span>
    </h2>
  );
}

function Cards(props: { cards: Card[] }) {
  return (
    <LayoutGrid class="uf-archive-body">
      <ul class="uf-archive-row">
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
                      <Show when={itemDate(item.date)}>{(date) => <time class="uf-archive-date eyebrow" datetime={item.date}>{date()}</time>}</Show>
                      <span data-cms-edit={editable(`cards.${index()}.items.${at()}.title`)}>{item.title}</span>
                      <Arrow class="uf-archive-arrow" />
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
 * With its arrow, the title folds the cards away and opens them again, with no script. The live site's arrows that
 * step through the cards are left out: the row scrolls and snaps instead.
 */
export default function Archive(props: { title?: string; showArrow?: boolean; showLine?: boolean; defaultState?: string; cards?: Card[]; id?: string; class?: string }) {
  const cards = () => props.cards ?? [];
  return (
    <section id={props.id} class={["uf-archive", props.class]} data-line={props.showLine ? "" : undefined}>
      <Show
        when={props.showArrow}
        fallback={
          <>
            <LayoutGrid class="uf-archive-head">
              <Title title={props.title} caret={false} />
            </LayoutGrid>
            <Cards cards={cards()} />
          </>
        }
      >
        <details class="uf-archive-fold" open={props.defaultState === "expanded" || isEditing() || undefined}>
          <LayoutGrid as="summary" class="uf-archive-head" onClick={(event) => isEditing() && event.preventDefault()}>
            <Title title={props.title} caret />
          </LayoutGrid>
          <Cards cards={cards()} />
        </details>
      </Show>
    </section>
  );
}
