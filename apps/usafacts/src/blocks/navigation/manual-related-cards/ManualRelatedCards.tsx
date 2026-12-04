import { editable, isEditing } from "@cms/solid/edit";
import type { JSX } from "@solidjs/web";
import { createMemo, Show } from "solid-js";
import { PageCards, shown } from "../page-cards";

/** An address as a page's path: without the site's origin, a query or a closing slash. */
const pathOf = (url: string | undefined) =>
  url
    ?.trim()
    .replace(/^https?:\/\/[^/]+/, "")
    .replace(/[?#].*$/, "")
    .replace(/(.)\/+$/, "$1") || undefined;

/**
 * Pages picked by hand (REL-2), as article cards three across, in the order they were picked: each card's address is
 * looked up among the pages, in the page's statement. An address no page has is left out. The live site's rewriting of
 * an answer's address for another place (locationType, location) isn't drawn: the addresses are used as written.
 */
export default function ManualRelatedCards(props: { title?: string; description?: string; cards?: readonly { url?: string }[]; pages?: unknown; id?: string; children?: JSX.Element }) {
  const cards = createMemo(() => {
    const found = shown(props.pages);
    return (props.cards ?? []).flatMap((card) => {
      const path = pathOf(card?.url);
      const page = path ? found.find((each) => pathOf(each.path) === path) : undefined;
      return page ? [page] : [];
    });
  });
  return (
    <Show when={cards().length > 0 || isEditing()}>
      <section id={props.id} class="uf-index">
        <Show when={props.title?.trim() || props.description?.trim()}>
          <div class="uf-index-header">
            <Show when={props.title?.trim()}>
              <h2 class="uf-index-title display-2" data-cms-edit={editable("title")}>
                {props.title}
              </h2>
            </Show>
            <Show when={props.description?.trim()}>
              <p class="uf-index-subheading body-lg" data-cms-edit={editable("description")}>
                {props.description}
              </p>
            </Show>
          </div>
        </Show>
        <Show when={cards().length > 0} fallback={<p class="uf-note body-sm">Add the addresses of the pages to show.</p>}>
          <PageCards cards={cards()} tile="ArticleCard" />
        </Show>
        {props.children}
      </section>
    </Show>
  );
}
