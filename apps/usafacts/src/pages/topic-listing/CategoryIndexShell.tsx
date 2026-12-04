import { createMemo, For, Show } from "solid-js";
import { part } from "../../measuring/fidelity";
import { Icon } from "../../icons/Icon";
import { publicHref } from "../../shared/links";
import { BreadcrumbLd, currentPath } from "../../head/ld";
import { PageCards, shown } from "../../blocks/navigation/page-cards";
import { LayoutGrid } from "../../blocks/layout/layout-grid/LayoutGrid";

interface Category {
  name?: string;
  url?: string;
  indexPageFilters?: unknown;
  indexPageFilterSlugs?: unknown;
}

interface Listed {
  page?: number;
  pages?: number;
  params?: Record<string, string>;
}

const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((each): each is string => typeof each === "string") : []);

/** The listing's address with these parameters, the rest of what it asked kept: a filter starts again at its first page. */
const hrefWith = (params: Record<string, string> | undefined, change: Record<string, string | undefined>) => {
  const search = new URLSearchParams({ ...params });
  for (const [name, value] of Object.entries(change)) {
    if (value) search.set(name, value);
    else search.delete(name);
  }
  const query = search.toString();
  return query ? `?${query}` : "?";
};

/**
 * A topic's listing (LIST-1), as the live site's category index draws it: the category above the title, its topics as
 * links that narrow the list by tag in the address (?filter=), the pages as rows, newest first, and "Load More", which
 * asks for the next page and shows every one before it too. The live site's search box in the list and its "More
 * topics" menu are left out.
 */
export default function CategoryIndexShell(props: { fields: Record<string, unknown>; queries?: Readonly<Record<string, unknown>> }) {
  // The category its address names, which its query found (ROUTE-3).
  const category = () => ((props.queries?.category as { items?: Category[] } | undefined)?.items?.[0] ?? {}) as Category;
  const name = () => category().name ?? "";
  const list = createMemo(() => (props.queries?.listed ?? {}) as Listed);
  const cards = createMemo(() => shown(props.queries?.listed));
  const chosen = () => list().params?.filter ?? "";
  const filters = createMemo(() => {
    const names = strings(category().indexPageFilters);
    const slugs = strings(category().indexPageFilterSlugs);
    return names.map((each, index) => ({ name: each, slug: slugs[index] || each.toLowerCase().replace(/[^a-z0-9]+/g, "-") }));
  });
  const more = () => (list().page ?? 1) < (list().pages ?? 1);
  return (
    <article class="uf-topic">
      <LayoutGrid class="uf-topic-layout" gridClass="uf-topic-grid">
        <header class="uf-topic-header" {...part("listing-header")}>
          <Show when={category().url}>
            {(url) => (
              <nav class="uf-trail" aria-label="Breadcrumb">
                <ol class="eyebrow">
                  <li>
                    <a href={publicHref(url())}>{name()}</a>
                  </li>
                </ol>
                <BreadcrumbLd trail={[{ title: name(), url: url() }]} current={{ title: `${name()} articles`, url: currentPath() }} />
              </nav>
            )}
          </Show>
          <h1 class="uf-topic-title display-1">
            {name()} articles
          </h1>
        </header>
        <div class="uf-index uf-topic-list" {...part("listing")}>
          <Show when={filters().length > 0}>
            <nav class="uf-filters" aria-label="Content filters">
              <Show when={filters().length > 1}>
                <a class="uf-filter" href={hrefWith(list().params, { filter: undefined, page: undefined })} aria-current={chosen() ? undefined : "true"}>
                  All
                </a>
              </Show>
              <For each={filters()}>
                {(filter) => (
                  <a class="uf-filter" href={hrefWith(list().params, { filter: filter.slug, page: undefined })} aria-current={chosen() === filter.slug ? "true" : undefined}>
                    {filter.name}
                  </a>
                )}
              </For>
            </nav>
          </Show>
          <Show
            when={cards().length > 0}
            fallback={
              <div class="uf-no-results">
                <Icon name="alert-16" />
                <p class="body-sm">
                  <span class="body-md">Sorry, there are no matches for your search.</span>
                  <br />
                  Try searching the full USAFacts site for more content.
                </p>
              </div>
            }
          >
            <PageCards cards={cards()} tile="Standard" dated />
          </Show>
          <Show when={more()}>
            <a class="uf-btn uf-topic-more" data-look="outline" href={hrefWith(list().params, { page: String((list().page ?? 1) + 1) })} aria-label={`Page ${(list().page ?? 1) + 1}`}>
              Load More
            </a>
          </Show>
        </div>
      </LayoutGrid>
    </article>
  );
}
