import { editable } from "@cms/solid/edit";
import { createMemo, Show } from "solid-js";
import { PageCards, shown } from "./cards";
import { publicHref } from "../../links";
import { LayoutGrid } from "../layout/LayoutGrid";

interface Category {
  name?: string;
  url?: string;
}

interface Listed {
  page?: number;
  pages?: number;
  params?: Record<string, string>;
}

const DESCRIPTION = "Fact-based answers to the questions we've all been asking and in depth analysis of trending topics";

/** A page of the list's address, keeping the rest of what the address asked. */
const pageHref = (params: Record<string, string> | undefined, page: number) => {
  const search = new URLSearchParams({ ...params });
  if (page > 1) search.set("page", String(page));
  else search.delete("page");
  const query = search.toString();
  return query ? `?${query}` : "?";
};

/**
 * A tag's index (SHELL-7): the pages tagged with the page's tag, newest first, twenty to a page, from the page type's
 * query; its category above the title, unless the category is the internal one. The live site's search in the list,
 * and the glossary's A-to-Z order, are left out.
 */
export default function TagIndexShell(props: { fields: Record<string, unknown>; queries?: Readonly<Record<string, unknown>> }) {
  const tag = () => (Array.isArray(props.fields.categoryTag) && typeof props.fields.categoryTag[0] === "string" ? props.fields.categoryTag[0] : "");
  const title = () => {
    const words = tag().replace(/[-_]+/g, " ").trim();
    return words ? `${words.charAt(0).toUpperCase()}${words.slice(1)} articles` : "Articles";
  };
  const category = () => {
    const value = props.fields.category as Category | undefined;
    return value?.name && value.url && !value.name.includes("_internal_use_only_") ? value : undefined;
  };
  const list = createMemo(() => (props.queries?.tagged ?? {}) as Listed);
  const cards = createMemo(() => shown(props.queries?.tagged));
  const page = () => list().page ?? 1;
  const pages = () => list().pages ?? 1;
  return (
    <article class="uf-tag-index">
      <LayoutGrid gridClass="uf-tag-index-grid">
        <header class="uf-tag-index-header">
          <Show when={category()}>
            {(value) => (
              <nav class="uf-trail" aria-label="Breadcrumb">
                <ol class="eyebrow">
                  <li>
                    <a href={publicHref(value().url)}>{value().name}</a>
                  </li>
                </ol>
              </nav>
            )}
          </Show>
          <h1 class="uf-tag-index-title display-1">{title()}</h1>
          <p class="uf-tag-index-description body-lg" data-cms-edit={editable("description")}>
            {typeof props.fields.description === "string" && props.fields.description.trim() ? props.fields.description : DESCRIPTION}
          </p>
        </header>
        <div class="uf-tag-index-list">
          <Show when={cards().length > 0} fallback={<p class="uf-note body-sm">No pages have this tag yet.</p>}>
            <PageCards cards={cards()} tile="Standard" />
          </Show>
          <Show when={pages() > 1}>
            <nav class="uf-pager" aria-label="Pages">
              <Show when={page() > 1}>
                <a class="uf-btn" data-look="outline" href={pageHref(list().params, page() - 1)}>
                  Previous page
                </a>
              </Show>
              <span class="uf-pager-at body-sm">
                Page {page()} of {pages()}
              </span>
              <Show when={page() < pages()}>
                <a class="uf-btn" data-look="outline" href={pageHref(list().params, page() + 1)}>
                  Next page
                </a>
              </Show>
            </nav>
          </Show>
        </div>
      </LayoutGrid>
    </article>
  );
}
