import { createMemo, For, Show } from "solid-js";
import { part } from "../../measuring/fidelity";
import { Icon } from "../../icons/Icon";
import BasicCard from "../../blocks/cards/basic-card/BasicCard";
import { PageCards, shown } from "../../blocks/navigation/page-cards";
import { Trending, exampleTerms, searchHref } from "../../site/Trending";
import { LayoutGrid } from "../../blocks/layout/layout-grid/LayoutGrid";

interface Listed {
  total?: number;
  params?: Record<string, string>;
}

const doc = (text: string) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] });

/**
 * The site's search (SEARCH-1): the form, which sends its words to this page as ?query=; with no words, the trending
 * cards; with words, the pages that match, best first, or the no-results state and its recommended searches. The live
 * site's trending cards and recommended searches come from its services; here both are the imported search examples'
 * terms, each a search. The AI overview, its sources and "ask a follow-up" are left out (SEARCH-4).
 */
export default function SearchShell(props: { fields: Record<string, unknown>; queries?: Readonly<Record<string, unknown>> }) {
  const list = createMemo(() => (props.queries?.results ?? {}) as Listed);
  const query = () => list().params?.query?.trim() ?? "";
  const results = createMemo(() => shown(props.queries?.results));
  const terms = createMemo(() => exampleTerms(props.queries?.examples));
  return (
    <article class="uf-search-page">
      <LayoutGrid class="uf-search-layout" gridClass="uf-search-grid">
        <form class="uf-search-form body-lg" action="/search" method="get" role="search" {...part("search-form")}>
          <input id="search-field" class="uf-search-input" name="query" type="text" aria-label="Search USAFacts content" placeholder="Ask a question or search" enterkeyhint="go" value={query()} autofocus={!query()} />
          <button type="submit" class="uf-search-submit" aria-label="Submit search">
            <Icon name="search" />
          </button>
        </form>
        <Show
          when={query()}
          fallback={<Trending terms={terms()} wide />}
        >
          <div class="uf-search-results" {...part("search-results")}>
            <Show
              when={results().length > 0}
              fallback={
                <div class="uf-search-none">
                  <h2 class="uf-search-heading display-3">No results found</h2>
                  <Show when={terms().length > 0}>
                    <div class="uf-search-suggested">
                      <h3 class="display-4">Recommended searches</h3>
                      <ul>
                        <For each={terms().slice(0, 4)}>
                          {(term) => (
                            <li>
                              <BasicCard type="Small" title={doc(term)} url={searchHref(term)} />
                            </li>
                          )}
                        </For>
                      </ul>
                    </div>
                  </Show>
                </div>
              }
            >
              <h2 class="uf-search-heading display-3">Search results</h2>
              <PageCards cards={results()} tile="Standard" dated />
            </Show>
          </div>
        </Show>
      </LayoutGrid>
    </article>
  );
}
