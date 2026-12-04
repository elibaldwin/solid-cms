import { editable } from "@cms/solid/edit";
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { publicHref } from "../../../shared/links";
import { Icon } from "../../../icons/Icon";
import { dayOf, formatDate, LONG } from "../../../shared/dates";
import { LayoutGrid } from "../../layout/layout-grid/LayoutGrid";

interface Item {
  title?: string;
  url?: string;
  date?: string;
}

export interface ArchiveCard {
  headline?: string;
  items?: Item[];
}

/** "October 5, 2026", as the live site writes an item's date. */
export const itemDate = (date: string | undefined): string | undefined => formatDate(date, LONG);

/** An archive's cards, a row that scrolls: static HTML the archive's island is given as its children (ISLAND-5). */
export default function ArchiveCards(props: { cards?: ArchiveCard[] }) {
  return (
    <LayoutGrid class="uf-archive-body">
      <ul class="uf-archive-row">
        <For each={props.cards ?? []}>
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
