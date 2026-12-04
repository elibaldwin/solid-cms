import { editable, isEditing } from "@cms/solid/edit";
import { Show } from "solid-js";
import RelatedCards, { relatedCards } from "./RelatedCards";

/**
 * "Keep exploring" (REL-1): pages in this page's category, then in its secondary one, newest first, from the query in
 * the page's statement. The live site ranks them by meaning with a search service; this is a stand-in for that.
 */
export default function RelatedPages(props: { titleText?: string; pages?: { items?: readonly unknown[] }; id?: string; class?: string }) {
  const cards = () => relatedCards(props.pages);
  const title = () => props.titleText || "Keep exploring";
  return (
    <Show when={cards().length > 0 || isEditing()}>
      <section id={props.id} class={["uf-related", props.class]} aria-label={title()}>
        <h2 class="uf-related-title display-2" data-cms-edit={editable("titleText")}>
          {title()}
        </h2>
        <Show when={cards().length === 0}>
          <p class="uf-note body-sm">No pages share this page's categories yet.</p>
        </Show>
        <RelatedCards cards={cards()} />
      </section>
    </Show>
  );
}
