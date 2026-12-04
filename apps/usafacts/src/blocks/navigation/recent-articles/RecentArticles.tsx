import { editable, isEditing } from "@cms/solid/edit";
import { Show } from "solid-js";
import { PageCards, shown } from "../page-cards";
import { publicHref } from "../../../shared/links";

/**
 * The newest articles in the chosen categories (REL-2), by when they were last updated, from the query in the page's
 * statement, and a button to all articles.
 */
export default function RecentArticles(props: { buttonText?: string; categories?: readonly { categoryData?: { url?: unknown } | null }[]; articles?: unknown; id?: string }) {
  const cards = () => (props.categories?.length ? shown(props.articles) : []);
  const allUrl = () => {
    const url = props.categories?.length === 1 ? props.categories[0]?.categoryData?.url : undefined;
    return typeof url === "string" && url ? `/articles/category${url}` : "/articles/";
  };
  return (
    <Show
      when={cards().length > 0}
      fallback={
        <Show when={isEditing()}>
          <p id={props.id} class="uf-note body-sm">
            Choose a category to list its newest articles.
          </p>
        </Show>
      }
    >
      <section id={props.id} class="uf-index uf-recent">
        <PageCards cards={cards()} tile="Standard" />
        <a class="uf-btn uf-index-all" data-look="outline" href={publicHref(allUrl())} data-cms-edit={editable("buttonText")}>
          {props.buttonText || "See all articles"}
        </a>
      </section>
    </Show>
  );
}
