import { editable, isEditing } from "@cms/solid/edit";
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { publicHref } from "../../links";
import { Arrow } from "../newsletter/newsletter";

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
    <h2 class="uf-archive-title">
      <Show when={props.caret}>
        <svg class="uf-archive-caret" viewBox="0 0 22 22" aria-hidden="true">
          <path d="M11 18V4M5 10l6-6 6 6" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </Show>
      <span data-cms-edit={editable("title")}>{props.title}</span>
    </h2>
  );
}

function Cards(props: { cards: Card[] }) {
  return (
    <div class="uf-layout uf-archive-body">
      <div class="uf-layout-grid">
        <ul class="uf-archive-row">
          <For each={props.cards}>
            {(card, index) => (
              <li class="uf-archive-card">
                <h3 class="uf-archive-headline" data-cms-edit={editable(`cards.${index()}.headline`)}>
                  {card.headline}
                </h3>
                <For each={card.items ?? []}>
                  {(item, at) => {
                    const inner = (): JSX.Element => (
                      <>
                        <Show when={itemDate(item.date)}>{(date) => <time class="uf-archive-date" datetime={item.date}>{date()}</time>}</Show>
                        <span data-cms-edit={editable(`cards.${index()}.items.${at()}.title`)}>{item.title}</span>
                        <Arrow class="uf-archive-arrow" />
                      </>
                    );
                    return (
                      <Show when={publicHref(item.url)} fallback={<span class="uf-archive-item">{inner()}</span>}>
                        {(href) => (
                          <a class="uf-archive-item" href={publicHref(href())}>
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
      </div>
    </div>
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
            <div class="uf-layout uf-archive-head">
              <div class="uf-layout-grid">
                <Title title={props.title} caret={false} />
              </div>
            </div>
            <Cards cards={cards()} />
          </>
        }
      >
        <details class="uf-archive-fold" open={props.defaultState === "expanded" || isEditing() || undefined}>
          <summary class="uf-layout uf-archive-head" onClick={(event) => isEditing() && event.preventDefault()}>
            <div class="uf-layout-grid">
              <Title title={props.title} caret />
            </div>
          </summary>
          <Cards cards={cards()} />
        </details>
      </Show>
    </section>
  );
}
