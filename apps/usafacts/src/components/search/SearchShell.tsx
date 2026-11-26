import { createMemo, For, Show } from "solid-js";
import { part } from "../../fidelity";
import { Icon } from "../../icons/Icon";
import BasicCard from "../cards/BasicCard";
import { PageCards, shown } from "../related/cards";

interface Listed {
  total?: number;
  params?: Record<string, string>;
}

const doc = (text: string) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] });
const searchHref = (term: string) => `/search?query=${encodeURIComponent(term)}`;

/** The imported search examples' terms, each once, in their order: what the cards with no results to show offer. */
export function exampleTerms(examples: unknown): string[] {
  const items = ((examples as { items?: { searchTerms?: unknown }[] } | undefined)?.items ?? []).flatMap((item) => (Array.isArray(item.searchTerms) ? item.searchTerms : []));
  const terms = items.map((each) => (typeof each === "object" && each !== null && typeof (each as { searchTerm?: unknown }).searchTerm === "string" ? (each as { searchTerm: string }).searchTerm.trim() : "")).filter(Boolean);
  const seen = new Set<string>();
  return terms.filter((term) => !seen.has(term.toLowerCase()) && seen.add(term.toLowerCase()));
}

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
      <div class="uf-grid uf-search-grid">
        <form class="uf-search-form" action="/search" method="get" role="search" {...part("search-form")}>
          <input id="search-field" class="uf-search-input" name="query" type="text" aria-label="Search USAFacts content" placeholder="Ask a question or search" enterkeyhint="go" value={query()} autofocus={!query()} />
          <button type="submit" class="uf-search-submit" aria-label="Submit search">
            <Icon name="search" />
          </button>
        </form>
        <Show
          when={query()}
          fallback={
            <section class="uf-trending" aria-label="Trending" {...part("trending")}>
              <h2 class="uf-trending-heading">
                <Icon name="trending-16" />
                Trending
              </h2>
              <ul class="uf-trending-list">
                <For each={terms().slice(0, 4)}>
                  {(term) => (
                    <li class="uf-trending-item">
                      <a href={searchHref(term)}>
                        <h3 class="uf-trending-title">{term}</h3>
                        <span class="uf-trending-arrow" aria-hidden="true">
                          <Icon name="arrow-right-full" />
                        </span>
                      </a>
                    </li>
                  )}
                </For>
              </ul>
            </section>
          }
        >
          <div class="uf-search-results" {...part("search-results")}>
            <Show
              when={results().length > 0}
              fallback={
                <div class="uf-search-none">
                  <h2 class="uf-search-heading">No results found</h2>
                  <Show when={terms().length > 0}>
                    <div class="uf-search-suggested">
                      <h3>Recommended searches</h3>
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
              <h2 class="uf-search-heading">Search results</h2>
              <PageCards cards={results()} tile="Standard" dated />
            </Show>
          </div>
        </Show>
      </div>
    </article>
  );
}
